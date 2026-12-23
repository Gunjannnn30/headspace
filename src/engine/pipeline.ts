import { runArrayForge } from './arrayForge.js';
import { analyzeCacheAlignment } from './cacheAligner.js';
import { runChunkDedup } from './chunkDedup.js';
import { detectContentKind } from './detector.js';
import { buildVaultRefId, computeFingerprint } from './hash.js';
import { runLogSift } from './logSift.js';
import { buildOutputShaper } from './outputShaper.js';
import { runPatchTrim } from './patchTrim.js';
import { calculateInputCost } from './pricing.js';
import { runProseDistill } from './proseDistill.js';
import { runSyntaxFold } from './syntaxFold.js';
import { estimateTokens, utf8ByteLength } from './tokenizer.js';
import type {
  CompressionMode,
  CompressionOptions,
  CompressionResult,
  ContentKind,
  EngineName,
  EngineSubResult,
  PipelineStageTrace,
  PreservedSignal,
  VaultReference,
} from './types.js';

function nowMs(): number {
  return typeof performance !== 'undefined' && performance.now
    ? performance.now()
    : Date.now();
}

function runMixedRouter(raw: string, mode: CompressionMode): EngineSubResult {
  // Split fenced code/json blocks from plain/log segments and compress each with its specialist engine.
  const fenceRegex = /```(json|ts|typescript|js|javascript|py|python|go|rust|java|diff)?\n([\s\S]*?)```/gi;
  let lastIndex = 0;
  let out = '';
  const allSignals: PreservedSignal[] = [];
  const appliedEngines: string[] = [];

  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(raw)) !== null) {
    const before = raw.slice(lastIndex, match.index);
    if (before.trim()) {
      const logCheck = detectContentKind(before);
      const res =
        logCheck.kind === 'logs'
          ? runLogSift(before, mode)
          : logCheck.kind === 'diff'
            ? runPatchTrim(before, mode)
            : runProseDistill(before, mode);
      out += res.compressed;
      allSignals.push(...res.preservedSignals);
      if (res.applied) appliedEngines.push(logCheck.kind === 'logs' ? 'LogSift' : 'ProseDistill');
    } else {
      out += before;
    }

    const lang = (match[1] ?? '').toLowerCase();
    const inner = match[2];
    let innerRes: EngineSubResult;
    if (lang === 'json') {
      innerRes = runArrayForge(inner, mode);
      if (innerRes.applied) appliedEngines.push('ArrayForge');
    } else if (lang === 'diff') {
      innerRes = runPatchTrim(inner, mode);
      if (innerRes.applied) appliedEngines.push('PatchTrim');
    } else if (lang) {
      innerRes = runSyntaxFold(inner, mode);
      if (innerRes.applied) appliedEngines.push('SyntaxFold');
    } else {
      const detected = detectContentKind(inner);
      innerRes = dispatchSingleEngine(detected.kind, inner, mode).result;
    }

    allSignals.push(...innerRes.preservedSignals);
    out += `\n\`\`\`${lang}\n${innerRes.compressed}\n\`\`\`\n`;
    lastIndex = fenceRegex.lastIndex;
  }

  const tail = raw.slice(lastIndex);
  if (tail.trim()) {
    const tailDet = detectContentKind(tail);
    const tailRes =
      tailDet.kind === 'logs'
        ? runLogSift(tail, mode)
        : tailDet.kind === 'json'
          ? runArrayForge(tail, mode)
          : runProseDistill(tail, mode);
    out += tailRes.compressed;
    allSignals.push(...tailRes.preservedSignals);
    if (tailRes.applied) appliedEngines.push(tailDet.kind === 'logs' ? 'LogSift' : tailDet.kind);
  } else {
    out += tail;
  }

  const uniqueEngines = [...new Set(appliedEngines)];
  const trimmedOut = out.trim();
  if (trimmedOut.length >= raw.length * 0.96) {
    return {
      compressed: raw,
      preservedSignals: allSignals.slice(0, 12),
      applied: false,
      detail: 'Mixed payload segments were already compact; kept byte-identical.',
      skippedReason: 'Low segment redundancy',
    };
  }

  return {
    compressed: trimmedOut,
    preservedSignals: allSignals.slice(0, 20),
    applied: true,
    detail: `MixedRouter dispatched segments across ${uniqueEngines.join(' + ') || 'sub-engines'}.`,
  };
}

function dispatchSingleEngine(
  kind: ContentKind,
  raw: string,
  mode: CompressionMode
): { engine: EngineName; result: EngineSubResult } {
  switch (kind) {
    case 'json':
      return { engine: 'ArrayForge', result: runArrayForge(raw, mode) };
    case 'logs':
      return { engine: 'LogSift', result: runLogSift(raw, mode) };
    case 'code':
      return { engine: 'SyntaxFold', result: runSyntaxFold(raw, mode) };
    case 'diff':
      return { engine: 'PatchTrim', result: runPatchTrim(raw, mode) };
    case 'rag':
      return { engine: 'ChunkDedup', result: runChunkDedup(raw, mode) };
    case 'mixed':
      return { engine: 'MixedRouter', result: runMixedRouter(raw, mode) };
    case 'prose':
    default:
      return { engine: 'ProseDistill', result: runProseDistill(raw, mode) };
  }
}

/**
 * Main Headspace Compression Pipeline.
 *
 * Lifecycle:
 *   1. Input Received (Tokenize + Byte Count)
 *   2. CacheAligner (KV-Cache Prefix Volatility Audit)
 *   3. ContentRouter (Multi-signal Payload Classification)
 *   4. Specialist Engine (ArrayForge / LogSift / SyntaxFold / PatchTrim / ChunkDedup / ProseDistill / MixedRouter)
 *   5. Budget Guard (auto-escalate to aggressive if targetBudget is exceeded)
 *   6. Vault (CCR content-addressed reference creation)
 *   7. OutputShaper (cache-safe tail directive)
 */
export function compress(input: string, options: CompressionOptions = {}): CompressionResult {
  const totalStart = nowMs();
  const modelId = options.modelId ?? 'gpt-4o';
  const requestedMode: CompressionMode = options.mode ?? 'balanced';
  const enableVault = options.enableVault !== false;
  const stages: PipelineStageTrace[] = [];

  // Stage 1: Input Received
  const s1Start = nowMs();
  const tokensBefore = estimateTokens(input, modelId);
  const bytesBefore = utf8ByteLength(input);
  stages.push({
    stage: 'Input Received',
    engine: 'Tokenizer',
    durationMs: +(nowMs() - s1Start).toFixed(2),
    inputTokens: tokensBefore,
    outputTokens: tokensBefore,
    deltaTokens: 0,
    status: 'applied',
    detail: `Counted ${tokensBefore.toLocaleString()} tokens (${bytesBefore.toLocaleString()} bytes) for ${modelId}.`,
  });

  // Stage 2: CacheAligner
  const s2Start = nowMs();
  const cacheReport = analyzeCacheAlignment(options.systemPrompt ?? '', modelId);
  stages.push({
    stage: 'CacheAligner',
    engine: 'PrefixGuard',
    durationMs: +(nowMs() - s2Start).toFixed(2),
    inputTokens: cacheReport.frozenPrefixTokens,
    outputTokens: cacheReport.frozenPrefixTokens,
    deltaTokens: 0,
    status: cacheReport.isStable ? 'applied' : 'warning',
    detail: cacheReport.isStable
      ? 'System prefix is byte-stable (high KV-cache hit rate).'
      : `Detected ${cacheReport.issues.length} volatile marker(s); cache bust at byte ${cacheReport.bustByteOffset}.`,
  });

  // Stage 3: ContentRouter
  const s3Start = nowMs();
  const detected =
    options.forceKind && options.forceKind !== 'auto'
      ? {
          kind: options.forceKind,
          confidence: 1,
          reason: `User override forced classifier to ${options.forceKind.toUpperCase()}`,
        }
      : detectContentKind(input);

  stages.push({
    stage: 'ContentRouter',
    engine: 'Classifier',
    durationMs: +(nowMs() - s3Start).toFixed(2),
    inputTokens: tokensBefore,
    outputTokens: tokensBefore,
    deltaTokens: 0,
    status: 'applied',
    detail: `Routed as ${detected.kind.toUpperCase()} (${Math.round(detected.confidence * 100)}%) — ${detected.reason}`,
  });

  // Stage 4: Specialist Engine Compression
  const s4Start = nowMs();
  let effectiveMode = requestedMode;
  let { engine, result: subResult } = dispatchSingleEngine(detected.kind, input, effectiveMode);

  // User-message protection check when prose is explicitly marked user-authored
  if (
    detected.kind === 'prose' &&
    options.compressUserText === false &&
    tokensBefore < 160
  ) {
    engine = 'PassThrough';
    subResult = {
      compressed: input,
      preservedSignals: [],
      applied: false,
      detail: 'Short user-like prose left byte-identical to protect user intent.',
      skippedReason: 'User prose safety guard',
    };
  }

  let tokensAfter = estimateTokens(subResult.compressed, modelId);
  stages.push({
    stage: 'Transform',
    engine,
    durationMs: +(nowMs() - s4Start).toFixed(2),
    inputTokens: tokensBefore,
    outputTokens: tokensAfter,
    deltaTokens: tokensAfter - tokensBefore,
    status: subResult.applied ? 'applied' : 'skipped',
    detail: subResult.detail,
  });

  // Stage 5: Target Budget Escalation
  if (
    options.targetBudget &&
    options.targetBudget > 0 &&
    tokensAfter > options.targetBudget &&
    effectiveMode !== 'aggressive' &&
    detected.kind !== 'prose'
  ) {
    const s5Start = nowMs();
    effectiveMode = 'aggressive';
    const escalated = dispatchSingleEngine(detected.kind, input, 'aggressive');
    const escTokens = estimateTokens(escalated.result.compressed, modelId);
    if (escTokens < tokensAfter) {
      subResult = escalated.result;
      const prev = tokensAfter;
      tokensAfter = escTokens;
      stages.push({
        stage: 'Budget Guard',
        engine: `${engine} (aggressive)`,
        durationMs: +(nowMs() - s5Start).toFixed(2),
        inputTokens: prev,
        outputTokens: escTokens,
        deltaTokens: escTokens - prev,
        status: 'applied',
        detail: `Auto-escalated to aggressive mode to move toward ${options.targetBudget.toLocaleString()}-token budget.`,
      });
    }
  }

  // Stage 6: Reversible Vault (CCR)
  const s6Start = nowMs();
  const bytesAfter = utf8ByteLength(subResult.compressed);
  let vaultRef: VaultReference | null = null;
  if (enableVault && subResult.applied) {
    vaultRef = {
      refId: buildVaultRefId(input),
      checksum: computeFingerprint(input),
      originalBytes: bytesBefore,
      compressedBytes: bytesAfter,
      originalTokens: tokensBefore,
      createdAt: new Date().toISOString(),
      ttlSeconds: 3600,
      contentKind: detected.kind,
      engine,
    };
  }
  stages.push({
    stage: 'Vault (CCR)',
    engine: 'SnapshotStore',
    durationMs: +(nowMs() - s6Start).toFixed(2),
    inputTokens: tokensAfter,
    outputTokens: tokensAfter,
    deltaTokens: 0,
    status: vaultRef ? 'applied' : 'skipped',
    detail: vaultRef
      ? `Original payload indexed under ${vaultRef.refId} (SHA-style checksum ${vaultRef.checksum.slice(0, 8)}…) for on-demand retrieval.`
      : 'Skipped snapshot indexing (payload unmodified or vault disabled).',
  });

  // Stage 7: Output Shaper
  const s7Start = nowMs();
  const outputShaper = buildOutputShaper(
    Boolean(options.outputShaper),
    options.verbosityLevel ?? 2,
    modelId
  );
  stages.push({
    stage: 'Output Shaper',
    engine: 'VerbosityTail',
    durationMs: +(nowMs() - s7Start).toFixed(2),
    inputTokens: tokensAfter,
    outputTokens: tokensAfter,
    deltaTokens: outputShaper.addedTokens,
    status: outputShaper.enabled ? 'applied' : 'skipped',
    detail: outputShaper.enabled
      ? `Appended ${outputShaper.addedTokens}-token L${outputShaper.level} verbosity instruction at tail (cache-safe).`
      : 'Output token steering disabled.',
  });

  const tokensSaved = Math.max(0, tokensBefore - tokensAfter);
  const compressionPct =
    tokensBefore > 0 ? +((tokensSaved / tokensBefore) * 100).toFixed(1) : 0;

  const estimatedCostBeforeUsd = calculateInputCost(tokensBefore, modelId);
  const estimatedCostAfterUsd = calculateInputCost(tokensAfter, modelId);
  const deltaPerCall = Math.max(0, estimatedCostBeforeUsd - estimatedCostAfterUsd);

  return {
    original: input,
    compressed: subResult.compressed,
    contentKind: detected.kind,
    detectionConfidence: detected.confidence,
    detectionReason: detected.reason,
    engine,
    mode: effectiveMode,
    modelId,
    tokensBefore,
    tokensAfter,
    tokensSaved,
    compressionPct,
    bytesBefore,
    bytesAfter,
    latencyMs: +(nowMs() - totalStart).toFixed(2),
    estimatedCostBeforeUsd,
    estimatedCostAfterUsd,
    estimatedSavedPer1kUsd: deltaPerCall * 1_000,
    estimatedSavedPer1mUsd: deltaPerCall * 1_000_000,
    preservedSignals: subResult.preservedSignals,
    cacheReport,
    outputShaper,
    vaultRef,
    stages,
    skippedReason: subResult.skippedReason,
  };
}
