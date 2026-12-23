import type { CompressionMode, EngineSubResult, PreservedSignal } from './types';

const CRITICAL_RE = /\b(FATAL|PANIC|CRITICAL|EMERGENCY|SEGFAULT|OOMKilled)\b/i;
const ERROR_RE = /\b(ERROR|ERR|EXCEPTION|TRACEBACK|FAILED|FAILURE|TIMEOUT|REFUSED|50[0-9])\b/i;
const WARN_RE = /\b(WARN|WARNING|DEGRADED|RETRY|THROTTLED)\b/i;
const STACK_FRAME_RE = /^\s+(at\s+|File\s+"|Caused by:|\.\.\.\s+\d+\s+more|goroutine\s+\d+|raise\s+)/;
const TIMESTAMP_RE = /\b(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?|\d{2}:\d{2}:\d{2}(?:\.\d+)?)\b/;

function normalizeTemplate(line: string): string {
  return line
    .replace(TIMESTAMP_RE, '<TS>')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<UUID>')
    .replace(/\b(?:req|trace|span|job|tx|id)[=:\s]+[A-Za-z0-9_-]{6,}\b/gi, '<ID>')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, '<IP>')
    .replace(/\b\d+(?:\.\d+)?\s*(?:ms|s|MB|KB|GB|B|%)\b/g, '<NUM>')
    .replace(/\b\d+\b/g, '<N>')
    .trim();
}

function extractTimestamp(line: string): string | null {
  const m = line.match(TIMESTAMP_RE);
  return m ? m[1] : null;
}

interface LogGroup {
  template: string;
  sampleLine: string;
  count: number;
  firstTs: string | null;
  lastTs: string | null;
  firstLine: number;
  lastLine: number;
}

function runJsonlLogSift(lines: string[], mode: CompressionMode): EngineSubResult | null {
  const parsed: Array<{ line: string; lineNo: number; obj: Record<string, unknown> }> = [];
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t) continue;
    try {
      const obj = JSON.parse(t);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        parsed.push({ line: t, lineNo: i + 1, obj: obj as Record<string, unknown> });
      }
    } catch {
      return null;
    }
  }
  if (parsed.length < 4) return null;

  const kept: string[] = [];
  const signals: PreservedSignal[] = [];
  const counts = new Map<string, { count: number; sample: string; firstTs: string; lastTs: string }>();

  for (const entry of parsed) {
    const lvl = String(entry.obj.level ?? entry.obj.severity ?? '').toUpperCase();
    const msg = String(entry.obj.msg ?? entry.obj.message ?? '');
    const ts = String(entry.obj.ts ?? entry.obj.timestamp ?? entry.obj.time ?? '');
    const isCritical = CRITICAL_RE.test(lvl) || CRITICAL_RE.test(msg);
    const isError = ERROR_RE.test(lvl) || ERROR_RE.test(msg);
    const isWarn = WARN_RE.test(lvl) || WARN_RE.test(msg);

    if (isCritical || isError || (isWarn && mode !== 'aggressive')) {
      kept.push(entry.line);
      signals.push({
        kind: isCritical ? 'fatal' : isError ? 'error' : 'warning',
        label: `${isCritical ? 'FATAL' : isError ? 'ERROR' : 'WARN'} line ${entry.lineNo}`,
        excerpt: entry.line.slice(0, 120),
        lineNumber: entry.lineNo,
      });
    } else {
      const key = `${lvl}|${normalizeTemplate(msg || entry.line)}`;
      const prev = counts.get(key);
      if (prev) {
        prev.count++;
        prev.lastTs = ts || prev.lastTs;
      } else {
        counts.set(key, { count: 1, sample: entry.line, firstTs: ts, lastTs: ts });
      }
    }
  }

  const out: string[] = [];
  for (const group of counts.values()) {
    if (group.count === 1) {
      out.push(group.sample);
    } else {
      out.push(
        `[×${group.count} identical template${group.firstTs && group.lastTs ? ` | ${group.firstTs} → ${group.lastTs}` : ''}] ${group.sample.slice(0, 180)}`
      );
    }
  }
  out.push(...kept);
  const compressed = out.join('\n');
  return {
    compressed,
    preservedSignals: signals.slice(0, 20),
    applied: compressed.length < lines.join('\n').length,
    detail: `LogSift collapsed ${counts.size} JSONL templates and preserved ${signals.length} error/fatal records verbatim.`,
  };
}

/**
 * LogSift — Structural server & agent log compressor.
 * Collapses repetitive INFO/DEBUG/TRACE log templates with occurrence counts and
 * time windows while keeping WARN, ERROR, FATAL, PANIC lines and stack traces verbatim.
 */
export function runLogSift(raw: string, mode: CompressionMode): EngineSubResult {
  const lines = raw.split('\n');
  const jsonlAttempt = runJsonlLogSift(lines, mode);
  if (jsonlAttempt && jsonlAttempt.applied) return jsonlAttempt;

  const preservedSignals: PreservedSignal[] = [];
  const templateGroups = new Map<string, LogGroup>();
  const outputLines: string[] = [];
  const retainedErrors: Array<{ lineNo: number; text: string }> = [];

  let collapsedCount = 0;
  let inStackTrace = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) continue;

    const lineNo = i + 1;
    const isCritical = CRITICAL_RE.test(trimmed);
    const isError = ERROR_RE.test(trimmed);
    const isWarn = WARN_RE.test(trimmed);
    const isStack = inStackTrace && STACK_FRAME_RE.test(line);

    if (isCritical || isError || isStack) {
      inStackTrace = true;
      retainedErrors.push({ lineNo, text: line });
      if (!isStack) {
        preservedSignals.push({
          kind: isCritical ? 'fatal' : 'error',
          label: `${isCritical ? 'FATAL' : 'ERROR'} (L${lineNo})`,
          excerpt: trimmed.slice(0, 130),
          lineNumber: lineNo,
        });
      }
      continue;
    }

    inStackTrace = false;

    if (isWarn && mode !== 'aggressive') {
      retainedErrors.push({ lineNo, text: line });
      preservedSignals.push({
        kind: 'warning',
        label: `WARN (L${lineNo})`,
        excerpt: trimmed.slice(0, 130),
        lineNumber: lineNo,
      });
      continue;
    }

    // Group repetitive INFO/DEBUG/TRACE/WARN-aggressive lines by normalized template
    const tmpl = normalizeTemplate(trimmed);
    const ts = extractTimestamp(trimmed);
    const existing = templateGroups.get(tmpl);
    if (existing) {
      existing.count += 1;
      existing.lastTs = ts ?? existing.lastTs;
      existing.lastLine = lineNo;
      collapsedCount += 1;
    } else {
      templateGroups.set(tmpl, {
        template: tmpl,
        sampleLine: trimmed,
        count: 1,
        firstTs: ts,
        lastTs: ts,
        firstLine: lineNo,
        lastLine: lineNo,
      });
    }
  }

  // Emit first line boundary for context
  const firstNonEmpty = lines.find((l) => l.trim().length > 0);
  const lastNonEmpty = [...lines].reverse().find((l) => l.trim().length > 0);

  if (templateGroups.size > 0) {
    outputLines.push(
      `# [LogSift Summary] ${lines.length} raw lines → ${templateGroups.size} unique templates (${collapsedCount} duplicates folded)`
    );
    for (const group of templateGroups.values()) {
      if (group.count === 1 && mode === 'safe') {
        outputLines.push(group.sampleLine);
      } else if (group.count === 1 && mode !== 'aggressive') {
        outputLines.push(group.sampleLine);
      } else {
        const span =
          group.firstTs && group.lastTs && group.firstTs !== group.lastTs
            ? ` | ${group.firstTs} → ${group.lastTs}`
            : group.firstTs
              ? ` | at ${group.firstTs}`
              : '';
        outputLines.push(
          `[×${group.count}${span}] ${group.sampleLine}`
        );
      }
    }
  }

  if (retainedErrors.length > 0) {
    outputLines.push('');
    outputLines.push(
      `# [Preserved Verbatim Signals — ${retainedErrors.length} critical/error/trace line${retainedErrors.length === 1 ? '' : 's'}]`
    );
    for (const err of retainedErrors) {
      outputLines.push(`L${err.lineNo}: ${err.text}`);
    }
  }

  if (mode === 'safe' && firstNonEmpty && lastNonEmpty) {
    preservedSignals.push({
      kind: 'boundary',
      label: 'Log stream boundaries retained',
      excerpt: `${firstNonEmpty.trim().slice(0, 60)} … ${lastNonEmpty.trim().slice(0, 60)}`,
    });
  }

  const compressed = outputLines.join('\n').trim();
  if (compressed.length >= raw.length * 0.96) {
    return {
      compressed: raw,
      preservedSignals: [],
      applied: false,
      detail: 'Log stream has minimal repetition; returned unchanged.',
      skippedReason: 'Low line repetition',
    };
  }

  return {
    compressed,
    preservedSignals: preservedSignals.slice(0, 20),
    applied: true,
    detail: `LogSift folded ${collapsedCount} repetitive lines into ${templateGroups.size} templates and kept ${retainedErrors.length} critical/trace lines verbatim.`,
  };
}
