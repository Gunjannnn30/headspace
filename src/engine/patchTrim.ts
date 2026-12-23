import type { CompressionMode, EngineSubResult, PreservedSignal } from './types';

/**
 * PatchTrim — Unified Git diff compressor.
 * Keeps every file header, hunk coordinate, addition, deletion, and minimal
 * surrounding context lines while collapsing noisy unchanged runs.
 */
export function runPatchTrim(raw: string, mode: CompressionMode): EngineSubResult {
  const lines = raw.split('\n');
  const ctxRadius = mode === 'safe' ? 2 : mode === 'balanced' ? 1 : 0;
  const out: string[] = [];
  const signals: PreservedSignal[] = [];

  let i = 0;
  let trimmedContextLines = 0;

  while (i < lines.length) {
    const line = lines[i];

    // File headers & metadata
    if (
      line.startsWith('diff --git ') ||
      line.startsWith('--- ') ||
      line.startsWith('+++ ')
    ) {
      out.push(line);
      if (line.startsWith('diff --git ')) {
        signals.push({
          kind: 'hunk',
          label: 'Changed file',
          excerpt: line.replace('diff --git ', ''),
          lineNumber: i + 1,
        });
      }
      i++;
      continue;
    }

    if (line.startsWith('index ') || line.startsWith('new file mode') || line.startsWith('deleted file mode')) {
      if (mode === 'safe') {
        out.push(line);
      } else {
        trimmedContextLines++;
      }
      i++;
      continue;
    }

    // Hunk header
    if (line.startsWith('@@ ')) {
      out.push(line);
      signals.push({
        kind: 'hunk',
        label: `Hunk (L${i + 1})`,
        excerpt: line.slice(0, 96),
        lineNumber: i + 1,
      });
      i++;

      // Gather hunk body lines until next diff/hunk header
      const hunkBody: string[] = [];
      while (
        i < lines.length &&
        !lines[i].startsWith('diff --git ') &&
        !lines[i].startsWith('@@ ') &&
        !lines[i].startsWith('--- ')
      ) {
        hunkBody.push(lines[i]);
        i++;
      }

      // Mark which lines are changed (+/-)
      const keep = new Array<boolean>(hunkBody.length).fill(false);
      for (let j = 0; j < hunkBody.length; j++) {
        const l = hunkBody[j];
        if (l.startsWith('+') || l.startsWith('-')) {
          keep[j] = true;
          for (let d = 1; d <= ctxRadius; d++) {
            if (j - d >= 0) keep[j - d] = true;
            if (j + d < hunkBody.length) keep[j + d] = true;
          }
        }
      }

      let skippedRun = 0;
      for (let j = 0; j < hunkBody.length; j++) {
        if (keep[j]) {
          if (skippedRun > 0) {
            out.push(`  … (${skippedRun} unchanged context line${skippedRun === 1 ? '' : 's'} omitted)`);
            trimmedContextLines += skippedRun;
            skippedRun = 0;
          }
          out.push(hunkBody[j]);
        } else {
          skippedRun++;
        }
      }
      if (skippedRun > 0) {
        out.push(`  … (${skippedRun} unchanged context line${skippedRun === 1 ? '' : 's'} omitted)`);
        trimmedContextLines += skippedRun;
      }
      continue;
    }

    out.push(line);
    i++;
  }

  const compressed = out.join('\n').trim();
  if (compressed.length >= raw.length * 0.96) {
    return {
      compressed: raw,
      preservedSignals: signals.slice(0, 12),
      applied: false,
      detail: 'Diff already has minimal context lines; kept byte-identical.',
      skippedReason: 'Minimal unchanged context',
    };
  }

  return {
    compressed,
    preservedSignals: signals.slice(0, 18),
    applied: true,
    detail: `PatchTrim kept every +/- edit verbatim and trimmed ${trimmedContextLines} unchanged context/metadata lines.`,
  };
}
