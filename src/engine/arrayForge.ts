import type { CompressionMode, EngineSubResult, PreservedSignal } from './types';

const ANOMALY_KEY_RE = /(error|err|fail|fatal|panic|exception|alert|status|severity|level|code)/i;
const ANOMALY_VAL_RE =
  /(error|fail|fatal|panic|exception|timeout|refused|denied|crash|oom|5\d{2}|4\d{2}|critical|degraded)/i;

interface NumericStats {
  mean: number;
  std: number;
  q1: number;
  q3: number;
  iqr: number;
}

function computeNumericStats(values: number[]): NumericStats | null {
  if (values.length < 4) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  const std = Math.sqrt(variance);
  const q1 = sorted[Math.floor(sorted.length * 0.25)];
  const q3 = sorted[Math.floor(sorted.length * 0.75)];
  return { mean, std, q1, q3, iqr: q3 - q1 };
}

function isObjectAnomalous(
  item: Record<string, unknown>,
  statsByKey: Map<string, NumericStats>,
  mode: CompressionMode
): { anomalous: boolean; reason: string; severity: 'error' | 'outlier' } | null {
  // 1. Check explicit error/status indicators
  for (const [key, val] of Object.entries(item)) {
    if (key === 'error' && val != null && val !== false && val !== '') {
      return { anomalous: true, reason: `error field populated (${String(val).slice(0, 60)})`, severity: 'error' };
    }
    if (ANOMALY_KEY_RE.test(key)) {
      if (typeof val === 'string' && ANOMALY_VAL_RE.test(val)) {
        return { anomalous: true, reason: `${key}=${val}`, severity: 'error' };
      }
      if (typeof val === 'number' && key.toLowerCase().includes('status') && val >= 400) {
        return { anomalous: true, reason: `${key}=${val}`, severity: 'error' };
      }
      if (val === false && /ok|success|healthy|valid/i.test(key)) {
        return { anomalous: true, reason: `${key}=false`, severity: 'error' };
      }
    }
    // Check nested error objects briefly
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const nested = val as Record<string, unknown>;
      if (nested.error || (typeof nested.status === 'string' && ANOMALY_VAL_RE.test(nested.status))) {
        return { anomalous: true, reason: `nested anomaly in ${key}`, severity: 'error' };
      }
    }
  }

  // 2. Check statistical numeric outliers (z-score + IQR fence)
  const zThreshold = mode === 'aggressive' ? 2.6 : mode === 'balanced' ? 2.1 : 1.7;
  const iqrMult = mode === 'aggressive' ? 2.2 : mode === 'balanced' ? 1.5 : 1.25;

  for (const [key, stats] of statsByKey.entries()) {
    const raw = item[key];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    const z = stats.std > 0 ? Math.abs((raw - stats.mean) / stats.std) : 0;
    const highFence = stats.q3 + iqrMult * stats.iqr;
    const lowFence = stats.q1 - iqrMult * stats.iqr;
    const isIqrOutlier = stats.iqr > 0 && (raw > highFence || raw < lowFence);
    if (z >= zThreshold || isIqrOutlier) {
      return {
        anomalous: true,
        reason: `outlier ${key}=${raw} (mean=${stats.mean.toFixed(1)}, z=${z.toFixed(1)})`,
        severity: 'outlier',
      };
    }
  }

  return null;
}

function summarizeConstantFields(items: Record<string, unknown>[]): {
  constants: Record<string, unknown>;
  varyingKeys: string[];
} {
  if (items.length < 3) {
    return { constants: {}, varyingKeys: Object.keys(items[0] ?? {}) };
  }
  const allKeys = new Set<string>();
  for (const it of items) {
    for (const k of Object.keys(it)) allKeys.add(k);
  }
  const constants: Record<string, unknown> = {};
  const varyingKeys: string[] = [];

  for (const key of allKeys) {
    const first = JSON.stringify(items[0][key]);
    let identical = true;
    for (let i = 1; i < items.length; i++) {
      if (JSON.stringify(items[i][key]) !== first) {
        identical = false;
        break;
      }
    }
    if (identical && items[0][key] !== undefined && first.length < 80) {
      constants[key] = items[0][key];
    } else {
      varyingKeys.push(key);
    }
  }
  return { constants, varyingKeys };
}

function compactObject(obj: Record<string, unknown>, mode: CompressionMode): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null && mode === 'aggressive') continue;
    if (typeof v === 'string' && mode !== 'safe' && v.length > 260) {
      out[k] = `${v.slice(0, 220)}…[+${v.length - 220} chars]`;
    } else {
      out[k] = v;
    }
  }
  return out;
}

function compressArray(
  arr: unknown[],
  mode: CompressionMode,
  preservedSignals: PreservedSignal[],
  pathLabel: string
): unknown {
  const minItems = mode === 'safe' ? 6 : 4;
  if (arr.length < minItems) {
    return arr.map((el) => compressNode(el, mode, preservedSignals, pathLabel));
  }

  const allObjects = arr.every((el) => el !== null && typeof el === 'object' && !Array.isArray(el));
  if (!allObjects) {
    const keepHead = mode === 'safe' ? 3 : 2;
    const keepTail = mode === 'safe' ? 2 : 1;
    if (arr.length <= keepHead + keepTail + 1) return arr;
    return [
      ...arr.slice(0, keepHead),
      `__omitted: ${arr.length - keepHead - keepTail} intermediate primitive items__`,
      ...arr.slice(-keepTail),
    ];
  }

  const objects = arr as Record<string, unknown>[];
  // Collect numeric statistics across fields
  const numericBuckets = new Map<string, number[]>();
  for (const item of objects) {
    for (const [k, v] of Object.entries(item)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        const list = numericBuckets.get(k) ?? [];
        list.push(v);
        numericBuckets.set(k, list);
      }
    }
  }
  const statsByKey = new Map<string, NumericStats>();
  for (const [k, vals] of numericBuckets.entries()) {
    const stats = computeNumericStats(vals);
    if (stats) statsByKey.set(k, stats);
  }

  const keepBoundaryHead = mode === 'safe' ? 2 : 1;
  const keepBoundaryTail = mode === 'safe' ? 2 : 1;
  const keptIndices = new Set<number>();

  for (let i = 0; i < Math.min(keepBoundaryHead, objects.length); i++) {
    keptIndices.add(i);
    preservedSignals.push({
      kind: 'boundary',
      label: `First item (${pathLabel}[${i}])`,
      excerpt: JSON.stringify(objects[i]).slice(0, 110),
    });
  }
  for (let i = Math.max(0, objects.length - keepBoundaryTail); i < objects.length; i++) {
    if (!keptIndices.has(i)) {
      keptIndices.add(i);
      preservedSignals.push({
        kind: 'boundary',
        label: `Last item (${pathLabel}[${i}])`,
        excerpt: JSON.stringify(objects[i]).slice(0, 110),
      });
    }
  }

  // Retain anomalous items (errors + statistical outliers)
  let anomalyCount = 0;
  for (let i = 0; i < objects.length; i++) {
    const check = isObjectAnomalous(objects[i], statsByKey, mode);
    if (check && check.anomalous) {
      if (!keptIndices.has(i)) {
        keptIndices.add(i);
        anomalyCount++;
      }
      preservedSignals.push({
        kind: check.severity === 'error' ? 'error' : 'outlier',
        label: `${check.severity === 'error' ? 'Error record' : 'Statistical outlier'} (${pathLabel}[${i}])`,
        excerpt: `${check.reason} — ${JSON.stringify(objects[i]).slice(0, 96)}`,
      });
    }
  }

  const { constants, varyingKeys } = summarizeConstantFields(objects);
  const constantKeys = Object.keys(constants);

  const sortedKept = [...keptIndices].sort((a, b) => a - b);
  const omittedCount = objects.length - sortedKept.length;

  // Build numeric summary ranges for omitted context
  const numericSummary: Record<string, string> = {};
  for (const [k, vals] of numericBuckets.entries()) {
    if (vals.length >= 4) {
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const stats = statsByKey.get(k);
      numericSummary[k] = stats
        ? `min=${min}, avg=${stats.mean.toFixed(1)}, max=${max}`
        : `min=${min}, max=${max}`;
    }
  }

  const retained = sortedKept.map((idx) => {
    const item = objects[idx];
    const slim: Record<string, unknown> = { __idx: idx };
    for (const [k, v] of Object.entries(item)) {
      if (mode !== 'safe' && constantKeys.includes(k)) continue;
      slim[k] = v;
    }
    return compactObject(slim, mode);
  });

  if (omittedCount <= 0) {
    return objects.map((obj) => compactObject(obj, mode));
  }

  return {
    __headspace: 'arrayforge_v1',
    totalItems: objects.length,
    retainedCount: retained.length,
    omittedCount,
    anomaliesPreserved: anomalyCount,
    ...(mode !== 'safe' && constantKeys.length > 0 ? { sharedFields: constants } : {}),
    varyingFields: varyingKeys.slice(0, 12),
    ...(Object.keys(numericSummary).length > 0 ? { numericRanges: numericSummary } : {}),
    samples: retained,
  };
}

function compressNode(
  node: unknown,
  mode: CompressionMode,
  preservedSignals: PreservedSignal[],
  pathLabel: string
): unknown {
  if (Array.isArray(node)) {
    return compressArray(node, mode, preservedSignals, pathLabel);
  }
  if (node !== null && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (v === null && mode === 'aggressive') continue;
      out[k] = compressNode(v, mode, preservedSignals, `${pathLabel}.${k}`);
    }
    return out;
  }
  return node;
}

/**
 * ArrayForge — Statistical JSON & structured array compressor.
 * Eliminates repetitive boilerplate & uniform records while retaining
 * first/last boundaries, errors, and statistical numeric outliers.
 */
export function runArrayForge(raw: string, mode: CompressionMode): EngineSubResult {
  try {
    const parsed: unknown = JSON.parse(raw.trim());
    const preservedSignals: PreservedSignal[] = [];
    const compacted = compressNode(parsed, mode, preservedSignals, '$');
    const serialized =
      mode === 'safe' ? JSON.stringify(compacted, null, 2) : JSON.stringify(compacted);

    // Ensure we never bloat tiny JSON payloads
    if (serialized.length >= raw.length * 0.96) {
      return {
        compressed: raw,
        preservedSignals: [],
        applied: false,
        detail: 'JSON payload is already compact; returned byte-identical.',
        skippedReason: 'Already minimal entropy',
      };
    }

    return {
      compressed: serialized,
      preservedSignals: preservedSignals.slice(0, 18),
      applied: true,
      detail: `ArrayForge folded uniform records and retained ${preservedSignals.length} boundary/anomaly signal${preservedSignals.length === 1 ? '' : 's'}.`,
    };
  } catch {
    return {
      compressed: raw,
      preservedSignals: [],
      applied: false,
      detail: 'Invalid JSON syntax; skipped ArrayForge.',
      skippedReason: 'JSON parse error',
    };
  }
}
