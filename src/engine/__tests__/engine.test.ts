import { describe, expect, it } from 'vitest';
import {
  analyzeCacheAlignment,
  compress,
  PRESET_SCENARIOS,
} from '../index';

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

  it('flags volatile timestamps and UUIDs in CacheAligner', () => {
    const badPrompt =
      'You are an assistant. Timestamp: 2026-12-24T02:15:30Z | id=8f4a21c0-9b3e-4d1a-a720-5c11f90e8b12';
    const report = analyzeCacheAlignment(badPrompt, 'claude-sonnet-4');
    expect(report.isStable).toBe(false);
    expect(report.issues.length).toBeGreaterThanOrEqual(2);
    expect(report.bustByteOffset).not.toBeNull();

    const goodPrompt = 'You are a concise software engineering assistant.';
    const clean = analyzeCacheAlignment(goodPrompt, 'claude-sonnet-4');
    expect(clean.isStable).toBe(true);
    expect(clean.issues).toHaveLength(0);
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
});
