import { getModelPricing } from './pricing.js';
import { estimateTokens } from './tokenizer.js';
import type { CacheAlignmentReport, CacheIssue } from './types.js';

interface Rule {
  category: CacheIssue['category'];
  severity: CacheIssue['severity'];
  regex: RegExp;
  description: string;
  recommendation: string;
}

const VOLATILITY_RULES: Rule[] = [
  {
    category: 'timestamp',
    severity: 'high',
    regex: /\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b/,
    description: 'Dynamic ISO timestamp inside system prefix invalidates KV-cache on every request.',
    recommendation: 'Move timestamps into the latest user/tool turn (live zone) or round to the hour.',
  },
  {
    category: 'uuid',
    severity: 'high',
    regex: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i,
    description: 'Random UUID in frozen prefix breaks byte-identical prefix matching.',
    recommendation: 'Pass request/trace IDs via HTTP headers or append them after the cached system prompt.',
  },
  {
    category: 'request-id',
    severity: 'medium',
    regex: /\b(?:req|request|session|trace|nonce|corr)[_-]?id\s*[:=]\s*["']?[A-Za-z0-9_-]{6,}["']?/i,
    description: 'Per-request identifier embedded in system instructions causes cache churn.',
    recommendation: 'Strip volatile request identifiers from static instructions; store in metadata.',
  },
  {
    category: 'counter',
    severity: 'medium',
    regex: /\b(?:current time|today is|utc now|unix epoch|attempt|turn)\s*[:=]\s*["']?[\d:./\- ]{4,}["']?/i,
    description: 'Mutating clock or turn counter inside the cached prefix forces full prefill recomputation.',
    recommendation: 'Keep the system prefix static and inject turn-varying values at the end of the conversation.',
  },
  {
    category: 'volatile-block',
    severity: 'low',
    regex: /\{\{\s*(?:now|timestamp|uuid|rand|request_id|date)\s*\}\}/i,
    description: 'Template placeholder resolves to a volatile value before the LLM call.',
    recommendation: 'Render dynamic template variables inside the live user message instead of the prefix.',
  },
];

/**
 * CacheAligner — Inspects a system prompt / frozen prefix for volatile tokens
 * that silently bust provider prompt-caching (KV-cache) prefixes.
 * Never rewrites the prompt; reports exact byte offsets & cost penalties.
 */
export function analyzeCacheAlignment(
  systemPrompt = '',
  modelId = 'gpt-4o'
): CacheAlignmentReport {
  const trimmed = systemPrompt.trim();
  const frozenPrefixChars = trimmed.length;
  const frozenPrefixTokens = estimateTokens(trimmed, modelId);

  if (!trimmed) {
    return {
      isStable: true,
      cacheHitProbability: 0.98,
      bustByteOffset: null,
      frozenPrefixChars: 0,
      frozenPrefixTokens: 0,
      estimatedWastePerCallUsd: 0,
      issues: [],
    };
  }

  const issues: CacheIssue[] = [];
  let earliestOffset: number | null = null;

  VOLATILITY_RULES.forEach((rule, idx) => {
    const m = rule.regex.exec(trimmed);
    if (m && m.index !== undefined) {
      issues.push({
        id: `cache_${rule.category}_${idx}`,
        severity: rule.severity,
        category: rule.category,
        description: rule.description,
        match: m[0],
        byteOffset: m.index,
        recommendation: rule.recommendation,
      });
      if (earliestOffset === null || m.index < earliestOffset) {
        earliestOffset = m.index;
      }
    }
  });

  issues.sort((a, b) => a.byteOffset - b.byteOffset);

  const isStable = issues.length === 0;
  const model = getModelPricing(modelId);
  const priceDeltaPerMillion = Math.max(0, model.inputPerMillion - model.cachedInputPerMillion);

  // Tokens located after the earliest volatile byte must be re-prefilled uncached.
  const invalidatedChars = earliestOffset === null ? 0 : Math.max(0, trimmed.length - earliestOffset);
  const invalidatedTokens =
    trimmed.length > 0 ? Math.round((invalidatedChars / trimmed.length) * frozenPrefixTokens) : 0;
  const estimatedWastePerCallUsd = (invalidatedTokens / 1_000_000) * priceDeltaPerMillion;

  const cacheHitProbability = isStable
    ? 0.96
    : Math.max(0.08, Math.min(0.75, earliestOffset! / Math.max(1, trimmed.length) * 0.8));

  return {
    isStable,
    cacheHitProbability,
    bustByteOffset: earliestOffset,
    frozenPrefixChars,
    frozenPrefixTokens,
    estimatedWastePerCallUsd,
    issues,
  };
}
