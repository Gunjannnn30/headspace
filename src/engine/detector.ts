import type { ContentKind } from './types';

export interface DetectionResult {
  kind: ContentKind;
  confidence: number;
  reason: string;
}

const LOG_LINE_RE =
  /^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}|\[\d{2}:\d{2}:\d{2}\]|(?:INFO|WARN|WARNING|ERROR|FATAL|DEBUG|TRACE|CRITICAL)\b|level=(?:info|warn|error|debug|fatal))/i;

const DIFF_HEADER_RE = /^(diff --git |--- a\/|\+\+\+ b\/|@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@)/m;

const CODE_KEYWORD_RE =
  /^\s*(import\s+[\w{*]|export\s+(?:default\s+)?(?:function|class|interface|type|const|async)|function\s+\w+|class\s+\w+|def\s+\w+\s*\(|async\s+def\s+|func\s+\w+|pub\s+(?:fn|struct|enum)|package\s+\w+|const\s+\w+\s*=\s*(?:async\s*)?\(|interface\s+\w+|type\s+\w+\s*=)/gm;

const RAG_MARKER_RE =
  /(^|\n)(?:---\s*(?:Chunk|Document|Source|Result|Passage)\s*#?\d+|#{1,3}\s*(?:Source|Document|Chunk|Result|Doc)\s*[:#]?\s*\d+|\[\d+\]\s*(?:Source|Title|URL|Doc):|Source:\s*\S+[\s\S]{0,120}(?:Score|Similarity|Relevance):)/gim;

/**
 * Classifies an incoming payload so the ContentRouter dispatches it to the
 * optimal specialized compressor.
 */
export function detectContentKind(raw: string): DetectionResult {
  const text = raw.trim();
  if (!text) {
    return { kind: 'prose', confidence: 0.5, reason: 'Empty input payload' };
  }

  // 1. Unified Git Diff
  const diffMatches = text.match(/^@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/gm) ?? [];
  if (DIFF_HEADER_RE.test(text) && (diffMatches.length >= 1 || /^diff --git /m.test(text))) {
    return {
      kind: 'diff',
      confidence: Math.min(0.99, 0.85 + diffMatches.length * 0.03),
      reason: `Detected unified diff markers (${diffMatches.length} hunk${diffMatches.length === 1 ? '' : 's'})`,
    };
  }

  // 2. Valid JSON payload
  if (
    (text.startsWith('{') && text.endsWith('}')) ||
    (text.startsWith('[') && text.endsWith(']'))
  ) {
    try {
      const parsed = JSON.parse(text);
      const isArr = Array.isArray(parsed);
      return {
        kind: 'json',
        confidence: 0.99,
        reason: isArr
          ? `Valid JSON array (${parsed.length} items)`
          : 'Valid structured JSON object',
      };
    } catch {
      // Fall through to mixed / heuristic checks
    }
  }

  const lines = text.split('\n');
  const nonEmptyLines = lines.filter((l) => l.trim().length > 0);
  const sampleCount = Math.max(1, nonEmptyLines.length);

  // 3. Mixed payload detection (contains fenced JSON/code + log blocks)
  const hasFenceJson = /```json[\s\S]*?```/i.test(text);
  const hasFenceCode = /```(?:ts|typescript|js|javascript|py|python|go|rust|java)[\s\S]*?```/i.test(text);
  const logLineCount = nonEmptyLines.filter((l) => LOG_LINE_RE.test(l.trim())).length;
  const logRatio = logLineCount / sampleCount;

  if ((hasFenceJson || hasFenceCode) && logLineCount >= 4) {
    return {
      kind: 'mixed',
      confidence: 0.91,
      reason: `Multi-segment agent turn (${logLineCount} log lines + structured fenced blocks)`,
    };
  }

  // 4. Server / Agent Logs
  if (logRatio >= 0.35 && logLineCount >= 3) {
    return {
      kind: 'logs',
      confidence: Math.min(0.98, 0.65 + logRatio * 0.32),
      reason: `${logLineCount}/${sampleCount} non-empty lines match structured log patterns`,
    };
  }

  // 5. RAG / Search Result Chunks
  const ragMatches = text.match(RAG_MARKER_RE) ?? [];
  if (ragMatches.length >= 2) {
    return {
      kind: 'rag',
      confidence: Math.min(0.94, 0.72 + ragMatches.length * 0.04),
      reason: `Detected ${ragMatches.length} retrieved document/chunk separators`,
    };
  }

  // Check paragraph-level repetitive headers or JSONL logs
  const jsonlLines = nonEmptyLines.filter((l) => {
    const t = l.trim();
    return t.startsWith('{') && t.endsWith('}');
  });
  if (jsonlLines.length >= 4 && jsonlLines.length / sampleCount >= 0.6) {
    return {
      kind: 'logs',
      confidence: 0.92,
      reason: `JSONL structured log stream (${jsonlLines.length} records)`,
    };
  }

  // 6. Source Code
  const codeHits = text.match(CODE_KEYWORD_RE) ?? [];
  const braceLines = nonEmptyLines.filter((l) => /[;{}]\s*$/.test(l)).length;
  const codeSignal = codeHits.length * 2 + (braceLines / sampleCount) * 8;
  if (codeHits.length >= 2 || codeSignal >= 4.5) {
    return {
      kind: 'code',
      confidence: Math.min(0.95, 0.6 + Math.min(codeSignal, 10) * 0.035),
      reason: `Matched ${codeHits.length} declaration keywords & structural syntax cues`,
    };
  }

  // 7. Mixed fallback (embedded JSON array inside prose/tool text)
  const embeddedJson = text.match(/\[\s*\{[\s\S]{80,}\}\s*\]/);
  if (embeddedJson && text.length > embeddedJson[0].length * 1.15) {
    return {
      kind: 'mixed',
      confidence: 0.82,
      reason: 'Embedded JSON array inside multi-part tool output',
    };
  }

  // 8. Prose / Natural Language
  return {
    kind: 'prose',
    confidence: 0.78,
    reason: 'Natural-language prose without dominant code, log, diff, or JSON structure',
  };
}
