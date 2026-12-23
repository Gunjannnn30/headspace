import type { CompressionMode, EngineSubResult, PreservedSignal } from './types';

const FILLER_PHRASES: Array<[RegExp, string]> = [
  [/\b(?:in order to)\b/gi, 'to'],
  [/\b(?:due to the fact that)\b/gi, 'because'],
  [/\b(?:at this point in time|at the present time)\b/gi, 'now'],
  [/\b(?:it is important to note that|please note that|note that)\b/gi, ''],
  [/\b(?:for the purpose of)\b/gi, 'for'],
  [/\b(?:in the event that)\b/gi, 'if'],
  [/\b(?:a large number of)\b/gi, 'many'],
  [/\b(?:in addition to this|additionally|furthermore|moreover),?\s*/gi, ''],
  [/\b(?:as a matter of fact|basically|essentially|actually|literally),?\s*/gi, ''],
  [/\b(?:take into consideration)\b/gi, 'consider'],
  [/\b(?:with respect to|in regard to|regarding the matter of)\b/gi, 'about'],
  [/\b(?:please be advised that|we would like to inform you that)\b/gi, ''],
];

const KEY_FACT_RE = /(\d+(?:\.\d+)?%|\$[\d,.]+|\b(?:not|never|must|required|critical|failed|error|warning|deprecated|before|after)\b|`[^`]+`)/i;

/**
 * ProseDistill — Safe extractive prose compressor with word-count floor.
 * Short prompts stay byte-identical (avoids hurting intent or wasting effort).
 * Longer prose drops boilerplate filler phrases and redundant duplicate sentences
 * while preserving numeric facts, negations, and code spans.
 */
export function runProseDistill(raw: string, mode: CompressionMode): EngineSubResult {
  const words = raw.trim().split(/\s+/).filter(Boolean);
  const wordFloor = mode === 'aggressive' ? 40 : mode === 'balanced' ? 75 : 120;

  if (words.length < wordFloor) {
    return {
      compressed: raw,
      preservedSignals: [],
      applied: false,
      detail: `Prose block has ${words.length} words (below ${wordFloor}-word safety floor); left byte-identical.`,
      skippedReason: `Below ${wordFloor}-word floor`,
    };
  }

  let text = raw;
  const signals: PreservedSignal[] = [];

  for (const [pattern, replacement] of FILLER_PHRASES) {
    text = text.replace(pattern, replacement);
  }

  // Collapse duplicate sentences across paragraphs
  const sentences = text.match(/[^.!?\n]+[.!?\n]*/g) ?? [text];
  const seen = new Set<string>();
  const kept: string[] = [];

  for (const rawSentence of sentences) {
    const clean = rawSentence.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const norm = clean.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (norm.length > 18 && seen.has(norm)) continue;
    seen.add(norm);

    const hasFact = KEY_FACT_RE.test(clean);
    if (hasFact) {
      signals.push({
        kind: 'key-fact',
        label: 'Fact / negation retained',
        excerpt: clean.slice(0, 110),
      });
    }

    if (mode === 'aggressive' && !hasFact && clean.length < 180 && kept.length >= 2) {
      // Drop pure filler sentences only in aggressive mode
      if (/^(this|that|it|these|those|we|our|you|please|thank|sure|great)\b/i.test(clean)) {
        continue;
      }
    }

    kept.push(clean);
  }

  const compressed = kept
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();

  if (compressed.length >= raw.length * 0.95) {
    return {
      compressed: raw,
      preservedSignals: signals.slice(0, 8),
      applied: false,
      detail: 'Prose is dense with low filler redundancy; returned byte-identical.',
      skippedReason: 'Dense prose (minimal redundancy)',
    };
  }

  return {
    compressed,
    preservedSignals: signals.slice(0, 12),
    applied: true,
    detail: `ProseDistill trimmed filler clauses & duplicate sentences while keeping ${signals.length} factual/negation anchor${signals.length === 1 ? '' : 's'}.`,
  };
}
