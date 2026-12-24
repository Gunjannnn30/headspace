import { describe, expect, it } from 'vitest';
import compressHandler from '../../../api/compress';
import { saveListWithQuota } from '../../utils/storage';
import {
  analyzeCacheAlignment,
  compress,
  measureCompression,
  MODEL_CATALOG,
  PRESET_SCENARIOS,
  PRICING_SNAPSHOT_DATE,
} from '../index';

function extractIsoTimestamps(text: string): number[] {
  const re = /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z\b/g;
  const stamps: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    stamps.push(Date.parse(match[0]));
  }
  return stamps;
}

function invokeHandler(req: { method: string; body?: unknown }) {
  let statusCode = 200;
  let jsonBody: unknown = null;
  const headers: Record<string, string> = {};
  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    setHeader(name: string, value: string) {
      headers[name] = value;
    },
    json(payload: unknown) {
      jsonBody = payload;
    },
    end() {},
  };
  compressHandler(req, res);
  return { statusCode, jsonBody: jsonBody as Record<string, unknown>, headers };
}

describe('Headspace Compression Engine', () => {
  it('compresses SRE logs dramatically while keeping FATAL and stack trace verbatim', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'sre-logs')!;
    const res = compress(preset.payload, { mode: 'balanced', modelId: 'gpt-4o' });
    expect(res.contentKind).toBe('logs');
    expect(res.engine).toBe('LogSift');
    expect(res.compressionPct).toBeGreaterThan(55);
    expect(res.compressed).toContain('FATAL');
    expect(res.compressed).toContain('PostgreSQL connection pool exhausted');
    expect(res.compressed).toContain('PostgresPool.acquire');
    expect(res.vaultRef).not.toBeNull();
  });

  it('keeps default SRE preset timestamps strictly monotonic and summary ranges chronological', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'sre-logs')!;
    const timestamps = extractIsoTimestamps(preset.payload);
    expect(timestamps.length).toBeGreaterThan(80);

    for (let i = 1; i < timestamps.length; i++) {
      expect(timestamps[i]).toBeGreaterThanOrEqual(timestamps[i - 1]);
    }

    const res = compress(preset.payload, { mode: 'balanced', modelId: 'gpt-4o' });
    // Verify no out-of-order warning on the fixed preset
    expect(res.compressed).not.toContain('Timestamp Notice');

    // Every emitted "[×N | start → end]" range must have start <= end
    const rangeRe = /\| (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z) → (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)\]/g;
    let rangeCount = 0;
    let m: RegExpExecArray | null;
    while ((m = rangeRe.exec(res.compressed)) !== null) {
      rangeCount++;
      expect(Date.parse(m[2])).toBeGreaterThanOrEqual(Date.parse(m[1]));
    }
    expect(rangeCount).toBeGreaterThan(0);
  });

  it('reports truthful min → max ranges and notices backward jumps on out-of-order logs', () => {
    const outOfOrderLogs = [
      '2026-12-24T02:10:00.000Z INFO [api] request ok path=/health',
      '2026-12-24T02:01:03.000Z INFO [api] request ok path=/health',
      '2026-12-24T02:05:30.000Z INFO [api] request ok path=/health',
      '2026-12-24T02:01:56.000Z INFO [api] request ok path=/health',
      '2026-12-24T02:03:00.000Z INFO [api] request ok path=/health',
      '2026-12-24T02:08:00.000Z INFO [api] request ok path=/health',
      '2026-12-24T02:09:00.000Z INFO [api] request ok path=/health',
      '2026-12-24T02:10:15.000Z INFO [api] request ok path=/health',
    ].join('\n');

    const res = compress(outOfOrderLogs, { mode: 'balanced' });
    expect(res.engine).toBe('LogSift');
    expect(res.compressed).toContain('Timestamp Notice');
    expect(res.compressed).toContain('2026-12-24T02:01:03.000Z → 2026-12-24T02:10:15.000Z');
  });

  it('computes truthful min → max ranges on out-of-order JSONL logs', () => {
    const jsonl = [
      '{"ts":"2026-12-24T02:09:00.000Z","level":"INFO","msg":"ping ok"}',
      '{"ts":"2026-12-24T02:01:00.000Z","level":"INFO","msg":"ping ok"}',
      '{"ts":"2026-12-24T02:05:00.000Z","level":"INFO","msg":"ping ok"}',
      '{"ts":"2026-12-24T02:08:00.000Z","level":"INFO","msg":"ping ok"}',
      '{"ts":"2026-12-24T02:02:00.000Z","level":"INFO","msg":"ping ok"}',
      '{"ts":"2026-12-24T02:04:00.000Z","level":"INFO","msg":"ping ok"}',
      '{"ts":"2026-12-24T02:11:00.000Z","level":"FATAL","msg":"boom"}',
    ].join('\n');

    const res = compress(jsonl, { mode: 'balanced' });
    expect(res.engine).toBe('LogSift');
    expect(res.compressed).toContain('Timestamp Notice');
    expect(res.compressed).toContain('2026-12-24T02:01:00.000Z → 2026-12-24T02:09:00.000Z');
    expect(res.compressed).toContain('FATAL');
  });

  it('compresses JSON arrays via ArrayForge while retaining errors and outliers', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'json-array')!;
    const res = compress(preset.payload, { mode: 'balanced', modelId: 'gpt-4o' });
    expect(res.contentKind).toBe('json');
    expect(res.engine).toBe('ArrayForge');
    expect(res.compressionPct).toBeGreaterThan(45);
    expect(res.compressed).toContain('503');
    expect(res.compressed).toContain('2840');
    expect(res.preservedSignals.length).toBeGreaterThan(0);
  });

  it('folds TypeScript code bodies while preserving exports, interfaces, and signatures', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'code-module')!;
    const res = compress(preset.payload, { mode: 'balanced', modelId: 'claude-sonnet-4' });
    expect(res.contentKind).toBe('code');
    expect(res.engine).toBe('SyntaxFold');
    expect(res.compressed).toContain('export interface GatewayConfig');
    expect(res.compressed).toContain('export function evaluateRateLimit');
    expect(res.compressed).toContain('export class TelemetryDispatcher');
    expect(res.tokensAfter).toBeLessThan(res.tokensBefore);
  });

  it('trims unchanged context in Git diffs while keeping every +/- edit', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'git-diff')!;
    const res = compress(preset.payload, { mode: 'balanced', modelId: 'gpt-4o' });
    expect(res.contentKind).toBe('diff');
    expect(res.engine).toBe('PatchTrim');
    expect(res.compressed).toContain("-  const model = body.model ?? 'gpt-3.5-turbo';");
    expect(res.compressed).toContain("+  const model = body.model ?? 'gpt-4o';");
    expect(res.compressed).toContain('+  enableOutputShaper: boolean;');
  });

  it('deduplicates overlapping RAG chunks using Jaccard similarity', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'rag-chunks')!;
    const res = compress(preset.payload, { mode: 'balanced', modelId: 'gpt-4o' });
    expect(res.contentKind).toBe('rag');
    expect(res.engine).toBe('ChunkDedup');
    expect(res.compressionPct).toBeGreaterThan(30);
    expect(res.compressed).toContain('merged near-duplicates');
  });

  it('routes mixed agent turns across multiple sub-engines', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'mixed-turn')!;
    const res = compress(preset.payload, { mode: 'balanced', modelId: 'gpt-4o' });
    expect(res.contentKind).toBe('mixed');
    expect(res.engine).toBe('MixedRouter');
    expect(res.compressed).toContain('FATAL');
    expect(res.compressed).toContain('disk_quota_exceeded');
  });

  it('leaves short prose byte-identical to protect user intent', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'short-prose')!;
    const res = compress(preset.payload, { mode: 'balanced', compressUserText: false });
    expect(res.contentKind).toBe('prose');
    expect(res.compressed).toBe(preset.payload);
    expect(res.tokensSaved).toBe(0);
  });

  it('handles empty input cleanly without throwing or creating vault entries', () => {
    const res = compress('', { mode: 'balanced' });
    expect(res.tokensBefore).toBe(0);
    expect(res.tokensAfter).toBe(0);
    expect(res.tokensSaved).toBe(0);
    expect(res.vaultRef).toBeNull();
  });

  it('flags volatile timestamps and UUIDs with true UTF-8 byte offsets in CacheAligner', () => {
    const unicodePrompt =
      '🚀 Prefix: 2026-12-24T02:15:30Z | id=8f4a21c0-9b3e-4d1a-a720-5c11f90e8b12';
    const report = analyzeCacheAlignment(unicodePrompt, 'claude-sonnet-4');
    expect(report.isStable).toBe(false);
    expect(report.issues.length).toBeGreaterThanOrEqual(2);
    expect(report.bustCharOffset).not.toBeNull();
    expect(report.bustByteOffset).not.toBeNull();
    // Emoji takes 4 UTF-8 bytes vs 2 UTF-16 code units, so byteOffset > charOffset
    expect(report.bustByteOffset!).toBeGreaterThan(report.bustCharOffset!);
    expect(unicodePrompt.slice(report.bustCharOffset!).startsWith('2026-12-24T02:15:30Z')).toBe(
      true
    );

    const goodPrompt = 'You are a concise software engineering assistant.';
    const clean = analyzeCacheAlignment(goodPrompt, 'claude-sonnet-4');
    expect(clean.isStable).toBe(true);
    expect(clean.issues).toHaveLength(0);
    expect(clean.bustCharOffset).toBeNull();
    expect(clean.bustByteOffset).toBeNull();
  });

  it('builds cache-safe OutputShaper instruction at the tail', () => {
    const res = compress(PRESET_SCENARIOS[0].payload, {
      outputShaper: true,
      verbosityLevel: 3,
    });
    expect(res.outputShaper.enabled).toBe(true);
    expect(res.outputShaper.cacheSafe).toBe(true);
    expect(res.outputShaper.appendedInstruction.length).toBeGreaterThan(20);
  });

  it('measures warm median and p95 timing statistics', () => {
    const preset = PRESET_SCENARIOS[0];
    const measured = measureCompression(
      preset.payload,
      { mode: 'balanced', modelId: 'gpt-4o' },
      { warmupRuns: 2, iterations: 5 }
    );
    expect(measured.timing.warmupRuns).toBe(2);
    expect(measured.timing.iterations).toBe(5);
    expect(measured.timing.samplesMs).toHaveLength(5);
    expect(measured.timing.medianMs).toBeGreaterThanOrEqual(measured.timing.minMs);
    expect(measured.timing.p95Ms).toBeGreaterThanOrEqual(measured.timing.medianMs);
    expect(measured.timing.maxMs).toBeGreaterThanOrEqual(measured.timing.p95Ms);
  });

  it('exposes pricing snapshot metadata and source links for every model', () => {
    expect(PRICING_SNAPSHOT_DATE).toMatch(/^\d{4}-\d{2}$/);
    for (const model of MODEL_CATALOG) {
      expect(model.sourceUrl.startsWith('https://')).toBe(true);
      expect(model.inputPerMillion).toBeGreaterThan(0);
    }
    const o3 = MODEL_CATALOG.find((m) => m.id === 'o3-mini')!;
    const flash = MODEL_CATALOG.find((m) => m.id === 'gemini-2.5-flash')!;
    expect(o3.cachedInputPerMillion).toBe(0.275);
    expect(flash.cachedInputPerMillion).toBe(0.03);
  });
});

describe('LocalStorage quota resilience', () => {
  it('evicts oldest items cleanly when QuotaExceededError occurs', () => {
    const mockStorage = {
      setItem(_key: string, value: string) {
        if (value.length > 45) {
          const err = new Error('quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        }
      },
    };
    const res = saveListWithQuota('k', ['newest-entry', 'mid-entry', 'old-entry-12345'], 10, mockStorage);
    expect(res.ok).toBe(true);
    expect(res.savedCount).toBeGreaterThan(0);
    expect(res.evictedCount).toBeGreaterThan(0);
    expect(res.error).toContain('evicted');
  });

  it('reports ok=false when even an empty list write fails', () => {
    const mockStorage = {
      setItem() {
        const err = new Error('quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      },
    };
    const res = saveListWithQuota('k', ['large-item'], 10, mockStorage);
    expect(res.ok).toBe(false);
    expect(res.error).toContain('quota exceeded');
  });
});

describe('Serverless /api/compress validation & UTF-8 limits', () => {
  it('rejects non-POST methods with 405', () => {
    const res = invokeHandler({ method: 'GET' });
    expect(res.statusCode).toBe(405);
  });

  it('rejects empty input with 400', () => {
    const res = invokeHandler({ method: 'POST', body: { input: '   ' } });
    expect(res.statusCode).toBe(400);
  });

  it('rejects invalid enum options with 400', () => {
    expect(
      invokeHandler({ method: 'POST', body: { input: 'hello', mode: 'turbo' } }).statusCode
    ).toBe(400);
    expect(
      invokeHandler({ method: 'POST', body: { input: 'hello', verbosityLevel: 9 } }).statusCode
    ).toBe(400);
    expect(
      invokeHandler({ method: 'POST', body: { input: 'hello', forceKind: 'xml' } }).statusCode
    ).toBe(400);
  });

  it('enforces the 500,000-byte limit using UTF-8 byte length (including multi-byte emojis)', () => {
    // 130,000 emojis = 260,000 UTF-16 code units, but 520,000 UTF-8 bytes (> 500 KB)
    const multiByte = '😀'.repeat(130_000);
    const res = invokeHandler({ method: 'POST', body: { input: multiByte } });
    expect(res.statusCode).toBe(413);
    expect(res.jsonBody.maxBytes).toBe(500_000);
  });

  it('flags unknownModelFallback when an unrecognized modelId is passed', () => {
    const res = invokeHandler({
      method: 'POST',
      body: { input: 'hello world', modelId: 'does-not-exist' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.jsonBody.modelId).toBe('gpt-4o');
    expect(res.jsonBody.unknownModelFallback).toBe(true);
  });

  it('returns 200 with compressed output and timing note for valid SRE logs', () => {
    const res = invokeHandler({
      method: 'POST',
      body: {
        input: PRESET_SCENARIOS[0].payload,
        mode: 'balanced',
        modelId: 'claude-sonnet-4',
        outputShaper: true,
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.jsonBody.ok).toBe(true);
    expect(res.jsonBody.engine).toBe('LogSift');
    expect(typeof res.jsonBody.timingNote).toBe('string');
  });
});
