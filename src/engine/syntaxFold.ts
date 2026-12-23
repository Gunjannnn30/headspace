import type { CompressionMode, EngineSubResult, PreservedSignal } from './types';

const DECLARATION_RE =
  /^\s*(export\s+(?:default\s+)?|pub\s+)?(import\s+|from\s+\S+\s+import\s+|interface\s+|type\s+\w+\s*=|class\s+|struct\s+|enum\s+|trait\s+|func\s+|def\s+|async\s+def\s+|(?:async\s+)?function\s+|const\s+\w+\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::\s*[^=]+)?=>)/;

const ERROR_STMT_RE = /\b(throw\s+new\s+|raise\s+|panic\(|return\s+err\b|catch\s*\(|except\b)/;

/**
 * SyntaxFold — Structure-aware code compressor for TypeScript, JavaScript,
 * Python, Go, Rust, and Java. Keeps imports, exports, types, interfaces,
 * signatures, doc comments (safe/balanced), and explicit error handlers while
 * folding verbose implementation bodies.
 */
export function runSyntaxFold(raw: string, mode: CompressionMode): EngineSubResult {
  const lines = raw.split('\n');
  const out: string[] = [];
  const preservedSignals: PreservedSignal[] = [];

  let i = 0;
  let foldedBlocks = 0;
  let foldedLines = 0;
  let braceDepth = 0;
  let inBlockComment = false;
  let pendingComment: string[] = [];

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Handle block comments / JSDoc
    if (trimmed.startsWith('/*')) {
      inBlockComment = !trimmed.includes('*/');
      if (mode === 'safe' || (mode === 'balanced' && trimmed.startsWith('/**'))) {
        pendingComment.push(line);
      } else {
        foldedLines++;
      }
      i++;
      continue;
    }
    if (inBlockComment) {
      if (mode === 'safe' || (mode === 'balanced' && pendingComment.length > 0 && pendingComment.length < 3)) {
        pendingComment.push(line);
      } else {
        foldedLines++;
      }
      if (trimmed.includes('*/')) inBlockComment = false;
      i++;
      continue;
    }

    // Blank lines
    if (!trimmed) {
      if (mode === 'safe' && out[out.length - 1] !== '') out.push('');
      i++;
      continue;
    }

    // Single-line comments
    if (trimmed.startsWith('//') || (trimmed.startsWith('#') && !trimmed.startsWith('#!'))) {
      if (mode === 'safe' && /TODO|FIXME|NOTE|SECURITY|IMPORTANT/i.test(trimmed)) {
        out.push(line);
      } else if (mode === 'safe' && trimmed.length < 90) {
        out.push(line);
      } else {
        foldedLines++;
      }
      i++;
      continue;
    }

    // Always preserve top-level declarations, imports, types, interfaces
    const isDecl = DECLARATION_RE.test(line);
    if (isDecl) {
      if (pendingComment.length > 0) {
        out.push(...pendingComment);
        pendingComment = [];
      }
      preservedSignals.push({
        kind: 'signature',
        label: `Declaration (L${i + 1})`,
        excerpt: trimmed.slice(0, 110),
        lineNumber: i + 1,
      });

      // Keep imports & single-line type aliases directly
      if (
        trimmed.startsWith('import ') ||
        trimmed.startsWith('from ') ||
        (trimmed.includes('type ') && trimmed.includes(';') && !trimmed.includes('{'))
      ) {
        out.push(line);
        i++;
        continue;
      }

      // Preserve interface / type object blocks fully in safe/balanced mode
      if (/\b(interface|enum|struct|type)\b/.test(trimmed) && trimmed.includes('{')) {
        let depth = (line.match(/{/g)?.length ?? 0) - (line.match(/}/g)?.length ?? 0);
        out.push(line);
        i++;
        let members = 0;
        while (i < lines.length && depth > 0) {
          const cur = lines[i];
          depth += (cur.match(/{/g)?.length ?? 0) - (cur.match(/}/g)?.length ?? 0);
          if (mode === 'aggressive' && members >= 6 && depth > 0) {
            foldedLines++;
          } else {
            out.push(cur);
            members++;
          }
          i++;
        }
        if (mode === 'aggressive' && members >= 6) {
          out.push('  /* ...remaining fields folded by SyntaxFold... */');
          out.push('}');
        }
        continue;
      }

      // Function / method body folding for brace-delimited languages
      const isFuncLike = /\b(function|func)\b|=>\s*\{/.test(trimmed);
      if (isFuncLike && trimmed.includes('{')) {
        out.push(line);
        let depth = (line.match(/{/g)?.length ?? 0) - (line.match(/}/g)?.length ?? 0);
        const bodyLines: string[] = [];
        const errorLines: string[] = [];
        const startLine = i;
        i++;
        while (i < lines.length && depth > 0) {
          const cur = lines[i];
          depth += (cur.match(/{/g)?.length ?? 0) - (cur.match(/}/g)?.length ?? 0);
          if (depth > 0) {
            bodyLines.push(cur);
            if (ERROR_STMT_RE.test(cur)) {
              errorLines.push(cur.trim());
            }
          }
          i++;
        }
        const minFoldThreshold = mode === 'aggressive' ? 4 : mode === 'balanced' ? 6 : 12;
        if (bodyLines.length >= minFoldThreshold) {
          const indent = (line.match(/^\s*/)?.[0] ?? '') + '  ';
          foldedBlocks++;
          foldedLines += bodyLines.length;
          if (mode === 'safe') {
            out.push(...bodyLines.slice(0, 3));
            out.push(`${indent}/* … ${bodyLines.length - 4} lines folded (SyntaxFold) … */`);
            out.push(bodyLines[bodyLines.length - 1]);
          } else {
            const errNote =
              errorLines.length > 0 ? ` | errors: ${errorLines[0].slice(0, 60)}` : '';
            out.push(`${indent}/* … ${bodyLines.length} lines folded (L${startLine + 2}-L${i - 1})${errNote} … */`);
          }
          if (errorLines.length > 0 && mode !== 'aggressive') {
            preservedSignals.push({
              kind: 'error',
              label: `Error guard (L${startLine + 1})`,
              excerpt: errorLines[0].slice(0, 100),
              lineNumber: startLine + 1,
            });
          }
          out.push(`${line.match(/^\s*/)?.[0] ?? ''}}`);
        } else {
          out.push(...bodyLines);
          out.push(`${line.match(/^\s*/)?.[0] ?? ''}}`);
        }
        continue;
      }

      // Python indented def folding
      if (/^\s*(?:async\s+)?def\s+\w+/.test(line) && trimmed.endsWith(':')) {
        const defIndent = line.match(/^\s*/)?.[0].length ?? 0;
        out.push(line);
        i++;
        const pyBody: string[] = [];
        while (i < lines.length) {
          const cur = lines[i];
          if (!cur.trim()) {
            pyBody.push(cur);
            i++;
            continue;
          }
          const curIndent = cur.match(/^\s*/)?.[0].length ?? 0;
          if (curIndent <= defIndent) break;
          pyBody.push(cur);
          i++;
        }
        const meaningful = pyBody.filter((l) => l.trim().length > 0);
        const minPyFold = mode === 'aggressive' ? 4 : mode === 'balanced' ? 6 : 12;
        if (meaningful.length >= minPyFold) {
          foldedBlocks++;
          foldedLines += meaningful.length;
          // Preserve docstring first line if present
          const first = meaningful[0].trim();
          const pad = ' '.repeat(defIndent + 4);
          if (first.startsWith('"""') || first.startsWith("'''")) {
            out.push(meaningful[0]);
          }
          out.push(`${pad}...  # ${meaningful.length} lines folded (SyntaxFold)`);
        } else {
          out.push(...pyBody);
        }
        continue;
      }
    }

    // Regular method inside class (TypeScript/Java style)
    const isClassMethod =
      braceDepth === 1 &&
      /^\s*(?:public|private|protected|async|static|\s)*\w+\s*\([^)]*\)\s*(?::\s*[^{]+)?\{\s*$/.test(line) &&
      !/^\s*(if|for|while|switch|catch)\b/.test(line);

    if (isClassMethod) {
      out.push(line);
      preservedSignals.push({
        kind: 'signature',
        label: `Method (L${i + 1})`,
        excerpt: trimmed.slice(0, 110),
        lineNumber: i + 1,
      });
      let depth = 1;
      const bodyLines: string[] = [];
      const errorLines: string[] = [];
      i++;
      while (i < lines.length && depth > 0) {
        const cur = lines[i];
        depth += (cur.match(/{/g)?.length ?? 0) - (cur.match(/}/g)?.length ?? 0);
        if (depth > 0) {
          bodyLines.push(cur);
          if (ERROR_STMT_RE.test(cur)) errorLines.push(cur.trim());
        }
        i++;
      }
      const indent = (line.match(/^\s*/)?.[0] ?? '') + '  ';
      if (bodyLines.length >= (mode === 'aggressive' ? 3 : mode === 'balanced' ? 5 : 10)) {
        foldedBlocks++;
        foldedLines += bodyLines.length;
        const errHint = errorLines.length > 0 ? ` | throws/catches: ${errorLines[0].slice(0, 50)}` : '';
        out.push(`${indent}/* … ${bodyLines.length} lines folded (SyntaxFold)${errHint} … */`);
      } else {
        out.push(...bodyLines);
      }
      out.push(`${line.match(/^\s*/)?.[0] ?? ''}}`);
      continue;
    }

    pendingComment = [];
    braceDepth += (line.match(/{/g)?.length ?? 0) - (line.match(/}/g)?.length ?? 0);
    out.push(line);
    i++;
  }

  const compressed = out.join('\n').trim();
  if (compressed.length >= raw.length * 0.94) {
    return {
      compressed: raw,
      preservedSignals: preservedSignals.slice(0, 12),
      applied: false,
      detail: 'Source file is concise enough that folding would save <6%; kept intact.',
      skippedReason: 'Already concise code',
    };
  }

  return {
    compressed,
    preservedSignals: preservedSignals.slice(0, 18),
    applied: true,
    detail: `SyntaxFold kept ${preservedSignals.length} signatures/types intact and folded ${foldedBlocks} verbose bodies (${foldedLines} lines).`,
  };
}
