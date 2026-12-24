import { estimateTokens } from '../src/engine/tokenizer.js';
import {
  LlmServiceError,
  resolveLlmConfig,
  rewriteWithLlm,
  SUPPORTED_PROVIDERS,
} from './_lib/llmProvider.js';
import type { ShortenStrength } from './_lib/llmProvider.js';

interface ApiRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
  end: () => void;
}

export const MAX_PROMPT_BYTES = 24_000;
export const MAX_GOALS_BYTES = 1_000;
const VALID_STRENGTHS: readonly ShortenStrength[] = ['gentle', 'balanced', 'short'];

// Best-effort in-memory per-IP rate limit (per warm serverless instance).
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 12;
const ipHits = new Map<string, number[]>();

function getClientIp(req: ApiRequest): string {
  const fwd = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  if (raw) {
    const first = raw.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.socket?.remoteAddress ?? 'unknown';
}

function checkRateLimit(ip: string, now: number): { allowed: boolean; retryAfterSec: number } {
  const prev = (ipHits.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - prev[0])) / 1000));
    ipHits.set(ip, prev);
    return { allowed: false, retryAfterSec };
  }
  prev.push(now);
  ipHits.set(ip, prev);
  if (ipHits.size > 500) {
    for (const [k, list] of ipHits) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) ipHits.delete(k);
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimiterForTests() {
  ipHits.clear();
}

export interface ShortenHandlerDeps {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

/**
 * Factory for POST /api/shorten so Vitest can test validation, unconfigured states,
 * rate limits, timeouts, and mocked LLM provider responses without network calls.
 */
export function createShortenHandler(deps: ShortenHandlerDeps = {}) {
  return async function shortenHandler(req: ApiRequest, res: ApiResponse) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({
        ok: false,
        code: 'METHOD_NOT_ALLOWED',
        error: 'Method not allowed. Send a POST request with JSON body { "input": "..." }.',
      });
      return;
    }

    const nowMs = (deps.now ?? Date.now)();
    const limit = checkRateLimit(getClientIp(req), nowMs);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: `Too many AI requests from this connection. Wait ${limit.retryAfterSec}s and try again, or use Quick Local Trim.`,
      });
      return;
    }

    let body: { input?: unknown; preserveGoals?: unknown; strength?: unknown };
    try {
      body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {}) as {
        input?: unknown;
        preserveGoals?: unknown;
        strength?: unknown;
      };
    } catch {
      res.status(400).json({
        ok: false,
        code: 'INVALID_JSON',
        error: 'Invalid JSON request body.',
      });
      return;
    }

    if (typeof body.input !== 'string' || !body.input.trim()) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_INPUT',
        error: 'Please paste some text to shorten.',
      });
      return;
    }

    const inputBytes = Buffer.byteLength(body.input, 'utf8');
    if (inputBytes > MAX_PROMPT_BYTES) {
      res.status(413).json({
        ok: false,
        code: 'PAYLOAD_TOO_LARGE',
        error: `Text is ${inputBytes.toLocaleString()} UTF-8 bytes, above the ${MAX_PROMPT_BYTES.toLocaleString()}-byte AI rewrite limit. Use Quick Local Trim for very large logs or files.`,
        maxBytes: MAX_PROMPT_BYTES,
        actualBytes: inputBytes,
      });
      return;
    }

    let preserveGoals: string | undefined;
    if (body.preserveGoals !== undefined) {
      if (typeof body.preserveGoals !== 'string') {
        res.status(400).json({
          ok: false,
          code: 'INVALID_GOALS',
          error: 'Field "preserveGoals" must be text.',
        });
        return;
      }
      const goalBytes = Buffer.byteLength(body.preserveGoals, 'utf8');
      if (goalBytes > MAX_GOALS_BYTES) {
        res.status(413).json({
          ok: false,
          code: 'GOALS_TOO_LARGE',
          error: `Goals to keep must be under ${MAX_GOALS_BYTES.toLocaleString()} UTF-8 bytes.`,
        });
        return;
      }
      preserveGoals = body.preserveGoals.trim() || undefined;
    }

    const strength: ShortenStrength =
      body.strength === undefined
        ? 'balanced'
        : VALID_STRENGTHS.includes(body.strength as ShortenStrength)
          ? (body.strength as ShortenStrength)
          : (() => {
              res.status(400).json({
                ok: false,
                code: 'INVALID_STRENGTH',
                error: 'Field "strength" must be one of: gentle, balanced, short.',
              });
              return 'balanced' as ShortenStrength;
            })();

    if (body.strength !== undefined && !VALID_STRENGTHS.includes(body.strength as ShortenStrength)) {
      return;
    }

    try {
      const config = resolveLlmConfig(deps.env ?? process.env);
      if (!config) {
        res.status(503).json({
          ok: false,
          code: 'LLM_NOT_CONFIGURED',
          error:
            'Live AI shortening is not configured on this server yet. Add an API key in Vercel Environment Variables, or use Quick Local Trim right now in your browser.',
          setup: {
            supportedProviders: SUPPORTED_PROVIDERS,
            requiredOneOf: ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY'],
            optionalVars: ['LLM_PROVIDER', 'LLM_MODEL', 'LLM_BASE_URL', 'LLM_TIMEOUT_MS'],
          },
        });
        return;
      }

      const output = await rewriteWithLlm(
        { input: body.input, preserveGoals, strength },
        config,
        deps.fetchImpl ?? fetch
      );

      const tokensBefore = estimateTokens(body.input);
      const tokensAfter = estimateTokens(output.revisedText);
      const tokensSaved = Math.max(0, tokensBefore - tokensAfter);
      const compressionPct =
        tokensBefore > 0 ? +(((tokensBefore - tokensAfter) / tokensBefore) * 100).toFixed(1) : 0;

      res.status(200).json({
        ok: true,
        mode: 'llm',
        provider: output.provider,
        model: output.model,
        revisedText: output.revisedText,
        changeSummary: output.changeSummary,
        tokensBefore,
        tokensAfter,
        tokensSaved,
        compressionPct,
        usage: output.usage,
        latencyMs: output.latencyMs,
        warning:
          'AI rewrites can subtly change meaning, numbers, tone, or rules. Always compare with your original text before using it.',
      });
    } catch (err) {
      if (err instanceof LlmServiceError) {
        res.status(err.status).json({
          ok: false,
          code: err.code,
          error: err.message,
        });
        return;
      }
      res.status(500).json({
        ok: false,
        code: 'INTERNAL_ERROR',
        error: 'An unexpected error occurred while contacting the AI provider.',
      });
    }
  };
}

export default createShortenHandler();
