import { compress } from './pipeline.js';
import type { CompressionOptions, CompressionResult } from './types.js';

export interface TimingStats {
  medianMs: number;
  p95Ms: number;
  minMs: number;
  maxMs: number;
  warmupRuns: number;
  iterations: number;
  samplesMs: number[];
}

export interface TimedCompression {
  result: CompressionResult;
  timing: TimingStats;
}

function nowMs(): number {
  return typeof performance !== 'undefined' && performance.now
    ? performance.now()
    : Date.now();
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

/**
 * Benchmarks compress() using discarded warm-up passes followed by repeated
 * timed runs, reporting the median and p95 latency.
 *
 * Why this differs from Studio's single-run figure:
 * A single call during initial React render can include V8 JIT warm-up,
 * regex compilation, GC pauses, and main-thread paint contention.
 */
export function measureCompression(
  input: string,
  options: CompressionOptions = {},
  {
    warmupRuns = 2,
    iterations = 9,
  }: { warmupRuns?: number; iterations?: number } = {}
): TimedCompression {
  // Disable vault ref overhead only if caller explicitly disabled it; otherwise keep identical work.
  let lastResult!: CompressionResult;
  for (let w = 0; w < warmupRuns; w++) {
    lastResult = compress(input, options);
  }

  const samples: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const start = nowMs();
    lastResult = compress(input, options);
    samples.push(+(nowMs() - start).toFixed(2));
  }

  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const medianMs =
    sorted.length % 2 === 1
      ? sorted[mid]
      : +(((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2).toFixed(2);

  return {
    result: lastResult,
    timing: {
      medianMs: +medianMs.toFixed(2),
      p95Ms: +percentile(sorted, 95).toFixed(2),
      minMs: +(sorted[0] ?? 0).toFixed(2),
      maxMs: +(sorted[sorted.length - 1] ?? 0).toFixed(2),
      warmupRuns,
      iterations,
      samplesMs: samples,
    },
  };
}
