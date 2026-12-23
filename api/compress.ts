import { compress } from '../src/engine/pipeline.js';
import type { CompressionOptions } from '../src/engine/types.js';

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
      mode?: CompressionOptions['mode'];
      modelId?: string;
      targetBudget?: number;
      outputShaper?: boolean;
      verbosityLevel?: 1 | 2 | 3;
      systemPrompt?: string;
      forceKind?: CompressionOptions['forceKind'];
    };

    if (typeof body.input !== 'string' || !body.input.trim()) {
      res.status(400).json({ error: 'Field "input" must be a non-empty string.' });
      return;
    }

    if (body.input.length > 500_000) {
      res.status(413).json({ error: 'Payload exceeds 500 KB serverless demo limit.' });
      return;
    }

    const result = compress(body.input, {
      mode: body.mode ?? 'balanced',
      modelId: body.modelId ?? 'gpt-4o',
      targetBudget: body.targetBudget,
      outputShaper: body.outputShaper ?? false,
      verbosityLevel: body.verbosityLevel ?? 2,
      systemPrompt: body.systemPrompt,
      forceKind: body.forceKind ?? 'auto',
      enableVault: true,
    });

    res.status(200).json({
      ok: true,
      engine: result.engine,
      contentKind: result.contentKind,
      detectionConfidence: result.detectionConfidence,
      tokensBefore: result.tokensBefore,
      tokensAfter: result.tokensAfter,
      tokensSaved: result.tokensSaved,
      compressionPct: result.compressionPct,
      latencyMs: result.latencyMs,
      estimatedSavedPer1kUsd: result.estimatedSavedPer1kUsd,
      vaultRef: result.vaultRef,
      preservedSignals: result.preservedSignals,
      cacheReport: result.cacheReport,
      outputShaper: result.outputShaper,
      compressed: result.compressed,
      stages: result.stages,
    });
  } catch (err) {
    res.status(400).json({
      error: 'Invalid JSON request body.',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
}
