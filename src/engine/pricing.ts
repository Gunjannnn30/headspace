import type { ModelPricing } from './types';

/**
 * Illustrative public API list-price assumptions (USD per 1M tokens).
 * Actual billing varies by tier, region, batch discounts, and provider updates.
 * Always reconcile against provider usage metadata for production accounting.
 */
export const PRICING_SNAPSHOT_DATE = '2026-12';
export const PRICING_DISCLAIMER =
  'Illustrative public API list-price snapshot (verified against vendor docs where available; tier/batch/cache-write rules vary). Token counts use a zero-dependency BPE-calibrated heuristic (~3–8% variance vs. provider tokenizers).';

export const MODEL_CATALOG: ModelPricing[] = [
  {
    id: 'gpt-4o',
    provider: 'OpenAI',
    label: 'GPT-4o',
    inputPerMillion: 2.5,
    cachedInputPerMillion: 1.25,
    outputPerMillion: 10.0,
    tokenMultiplier: 1.0,
    contextWindow: 128_000,
    sourceUrl: 'https://openai.com/api/pricing/',
  },
  {
    id: 'gpt-4.1',
    provider: 'OpenAI',
    label: 'GPT-4.1',
    inputPerMillion: 2.0,
    cachedInputPerMillion: 0.5,
    outputPerMillion: 8.0,
    tokenMultiplier: 0.98,
    contextWindow: 1_000_000,
    sourceUrl: 'https://openai.com/api/pricing/',
  },
  {
    id: 'claude-sonnet-4',
    provider: 'Anthropic',
    label: 'Claude Sonnet 4',
    inputPerMillion: 3.0,
    cachedInputPerMillion: 0.3,
    outputPerMillion: 15.0,
    tokenMultiplier: 1.08,
    contextWindow: 200_000,
    sourceUrl: 'https://www.anthropic.com/pricing',
  },
  {
    id: 'claude-opus-4',
    provider: 'Anthropic',
    label: 'Claude Opus 4.0',
    inputPerMillion: 15.0,
    cachedInputPerMillion: 1.5,
    outputPerMillion: 75.0,
    tokenMultiplier: 1.08,
    contextWindow: 200_000,
    sourceUrl: 'https://www.anthropic.com/pricing',
  },
  {
    id: 'gemini-2.5-pro',
    provider: 'Google',
    label: 'Gemini 2.5 Pro',
    inputPerMillion: 1.25,
    cachedInputPerMillion: 0.31,
    outputPerMillion: 10.0,
    tokenMultiplier: 0.96,
    contextWindow: 1_000_000,
    sourceUrl: 'https://ai.google.dev/pricing',
  },
  {
    id: 'gemini-2.5-flash',
    provider: 'Google',
    label: 'Gemini 2.5 Flash',
    inputPerMillion: 0.3,
    cachedInputPerMillion: 0.03,
    outputPerMillion: 2.5,
    tokenMultiplier: 0.96,
    contextWindow: 1_000_000,
    sourceUrl: 'https://ai.google.dev/pricing',
  },
  {
    id: 'deepseek-v3',
    provider: 'DeepSeek',
    label: 'DeepSeek V3',
    inputPerMillion: 0.27,
    cachedInputPerMillion: 0.07,
    outputPerMillion: 1.1,
    tokenMultiplier: 1.02,
    contextWindow: 128_000,
    sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
  },
  {
    id: 'o3-mini',
    provider: 'OpenAI',
    label: 'o3-mini',
    inputPerMillion: 1.1,
    cachedInputPerMillion: 0.275,
    outputPerMillion: 4.4,
    tokenMultiplier: 1.0,
    contextWindow: 200_000,
    sourceUrl: 'https://openai.com/api/pricing/',
  },
];

export function getModelPricing(modelId = 'gpt-4o'): ModelPricing {
  return MODEL_CATALOG.find((m) => m.id === modelId) ?? MODEL_CATALOG[0];
}

export function calculateInputCost(tokens: number, modelId = 'gpt-4o'): number {
  const model = getModelPricing(modelId);
  return (tokens / 1_000_000) * model.inputPerMillion;
}

export function formatUsd(amount: number): string {
  if (amount === 0) return '$0.00';
  if (amount < 0.01) return `$${amount.toFixed(5)}`;
  if (amount < 1) return `$${amount.toFixed(4)}`;
  if (amount < 1000) return `$${amount.toFixed(2)}`;
  return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}
