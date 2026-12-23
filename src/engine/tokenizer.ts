import { getModelPricing } from './pricing.js';

/**
 * Fast, deterministic, zero-dependency token estimator.
 *
 * Splits text using a lightweight BPE-inspired regex capturing:
 * - Words / identifiers (splitting camelCase & long runs)
 * - Numeric sequences (typically 1-3 digits per token in modern tokenizers)
 * - Punctuation clusters & JSON/code structural symbols
 * - Indentation / newline runs
 *
 * Calibrated per LLM family via `tokenMultiplier`.
 */
const TOKEN_PATTERN =
  /[A-Z]{2,}(?=[A-Z][a-z]|\b)|[A-Z]?[a-z]+|[0-9]{1,3}|[^\sA-Za-z0-9]+|\n+/g;

export function estimateTokens(text: string, modelId = 'gpt-4o'): number {
  if (!text) return 0;
  const pricing = getModelPricing(modelId);
  let count = 0;

  // Use exec loop to avoid allocating huge intermediate arrays on large logs.
  TOKEN_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_PATTERN.exec(text)) !== null) {
    const seg = match[0];
    if (seg.charCodeAt(0) === 10) {
      count += Math.ceil(seg.length / 2);
    } else if (seg.length <= 4) {
      count += 1;
    } else if (/^[A-Za-z]+$/.test(seg)) {
      count += Math.ceil(seg.length / 5.2);
    } else {
      count += Math.ceil(seg.length / 2.2);
    }
  }

  return Math.max(1, Math.round(count * pricing.tokenMultiplier));
}

export function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return Buffer.byteLength(text, 'utf8');
}

export function tokenizeSegments(text: string): Array<{
  kind: 'word' | 'number' | 'symbol' | 'newline';
  text: string;
}> {
  const out: Array<{ kind: 'word' | 'number' | 'symbol' | 'newline'; text: string }> = [];
  if (!text) return out;
  TOKEN_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_PATTERN.exec(text)) !== null) {
    const seg = match[0];
    if (seg.charCodeAt(0) === 10) {
      out.push({ kind: 'newline', text: seg });
    } else if (/^[0-9]/.test(seg)) {
      out.push({ kind: 'number', text: seg });
    } else if (/^[A-Za-z]/.test(seg)) {
      out.push({ kind: 'word', text: seg });
    } else {
      out.push({ kind: 'symbol', text: seg });
    }
  }
  return out;
}
