import { compress } from '../src/engine/pipeline.js';
import { MODEL_CATALOG } from '../src/engine/pricing.js';
import type { CompressionMode, CompressionOptions, ContentKind } from '../src/engine/types.js';

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
  end: () => void;
}

const MAX_BYTES = 500_000;
const VALID_MODES: readonly CompressionMode[] = ['safe', 'balanced', 'aggressive'];
const VALID_KINDS: ReadonlyArray<ContentKind | 'auto'> = [
  'auto',
  'json',
  'logs',
  'code',
  'diff',
  'rag',
  'prose',
  'mixed',
];

/**
 * Live Vercel Serverless endpoint: POST /api/compress
 * Runs the exact same zero-dependency Headspace engine as the browser studio.
 */
export default function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({
      error: 'Method not allowed. Send a POST request with JSON body { "input": "...", "mode": "balanced" }.',
    });
    return;
  }

  try {
    const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {}) as {
      input?: unknown;
      mode?: unknown;
      modelId?: unknown;
      targetBudget?: unknown;
      outputShaper?: unknown;
      verbosityLevel?: unknown;
      systemPrompt?: unknown;
      forceKind?: unknown;
    };

    if (typeof body.input !== 'string' || !body.input.trim()) {
      res.status(400).json({ error: 'Field "input" must be a non-empty string.' });
      return;
    }

    const byteLength = Buffer.byteLength(body.input, 'utf8');
    if (byteLength > MAX_BYTES) {
      res.status(413).json({
        error: `Payload is ${byteLength.toLocaleString()} UTF-8 bytes, exceeding the 500,000-byte serverless demo limit.`,
        maxBytes: MAX_BYTES,
        actualBytes: byteLength,
      });
      return;
    }

    const mode: CompressionMode =
      body.mode === undefined
        ? 'balanced'
        : VALID_MODES.includes(body.mode as CompressionMode)
          ? (body.mode as CompressionMode)
          : (() => {
              throw new RangeError('Field "mode" must be one of: safe, balanced, aggressive.');
            })();

    const forceKind: CompressionOptions['forceKind'] =
      body.forceKind === undefined
        ? 'auto'
        : VALID_KINDS.includes(body.forceKind as ContentKind | 'auto')
          ? (body.forceKind as ContentKind | 'auto')
          : (() => {
              throw new RangeError(
                'Field "forceKind" must be one of: auto, json, logs, code, diff, rag, prose, mixed.'
              );
            })();

    const verbosityLevel: 1 | 2 | 3 =
      body.verbosityLevel === undefined
        ? 2
        : body.verbosityLevel === 1 || body.verbosityLevel === 2 || body.verbosityLevel === 3
          ? body.verbosityLevel
          : (() => {
              throw new RangeError('Field "verbosityLevel" must be 1, 2, or 3.');
            })();

    const targetBudget =
      body.targetBudget === undefined
        ? undefined
        : typeof body.targetBudget === 'number' && Number.isFinite(body.targetBudget) && body.targetBudget >= 0
          ? body.targetBudget
          : (() => {
              throw new RangeError('Field "targetBudget" must be a non-negative finite number.');
            })();

    const requestedModel =
      typeof body.modelId === 'string' && body.modelId.trim() ? body.modelId.trim() : 'gpt-4o';
    const knownModel = MODEL_CATALOG.some((m) => m.id === requestedModel);
    const modelId = knownModel ? requestedModel : 'gpt-4o';
    const systemPrompt = typeof body.systemPrompt === 'string' ? body.systemPrompt : undefined;
    const outputShaper = typeof body.outputShaper === 'boolean' ? body.outputShaper : false;

    const result = compress(body.input, {
      mode,
      modelId,
      targetBudget,
      outputShaper,
      verbosityLevel,
      systemPrompt,
      forceKind,
      enableVault: true,
    });

    res.status(200).json({
      ok: true,
      engine: result.engine,
      contentKind: result.contentKind,
      detectionConfidence: result.detectionConfidence,
      modelId: result.modelId,
      unknownModelFallback: !knownModel,
      tokensBefore: result.tokensBefore,
      tokensAfter: result.tokensAfter,
      tokensSaved: result.tokensSaved,
      compressionPct: result.compressionPct,
      latencyMs: result.latencyMs,
      timingNote: 'Single server invocation via performance.now(); includes runtime/cold-start variance.',
      estimatedSavedPer1kUsd: result.estimatedSavedPer1kUsd,
      vaultRef: result.vaultRef,
      preservedSignals: result.preservedSignals,
      cacheReport: result.cacheReport,
      outputShaper: result.outputShaper,
      compressed: result.compressed,
      stages: result.stages,
    });
  } catch (err) {
    if (err instanceof RangeError) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(400).json({
      error: 'Invalid JSON request body.',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
}
