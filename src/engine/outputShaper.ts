import { estimateTokens } from './tokenizer.js';
import type { OutputShaperReport } from './types.js';

const VERBOSITY_PRESETS: Record<1 | 2 | 3, { instruction: string; range: [number, number] }> = {
  1: {
    instruction:
      'Response style: Be direct and concise. Avoid repeating context already supplied in the prompt.',
    range: [14, 24],
  },
  2: {
    instruction:
      'Response style: Skip conversational preambles, restatements, and closing filler. Return the answer, key evidence, and exact diffs/commands only.',
    range: [26, 38],
  },
  3: {
    instruction:
      'Response style: Ultra-terse output mode. Lead with the conclusion. Bullet facts or minimal code patch only; no prose padding or meta-commentary.',
    range: [36, 52],
  },
};

/**
 * OutputShaper — Generates a cache-safe verbosity directive designed to be
 * appended strictly at the TAIL of the system prompt so earlier cached prefix
 * tokens continue to hit the provider KV-cache.
 */
export function buildOutputShaper(
  enabled: boolean,
  level: 1 | 2 | 3 = 2,
  modelId = 'gpt-4o'
): OutputShaperReport {
  if (!enabled) {
    return {
      enabled: false,
      level,
      appendedInstruction: '',
      addedTokens: 0,
      estimatedReductionPct: [0, 0],
      cacheSafe: true,
    };
  }
  const preset = VERBOSITY_PRESETS[level];
  return {
    enabled: true,
    level,
    appendedInstruction: preset.instruction,
    addedTokens: estimateTokens(preset.instruction, modelId),
    estimatedReductionPct: preset.range,
    cacheSafe: true,
  };
}
