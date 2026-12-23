import type { CompressionMode, EngineSubResult, PreservedSignal } from './types';

function buildShingles(text: string): Set<string> {
  // Strip metadata header lines (e.g., "--- Chunk #1 | Source: ... | Score: ...")
  const body = text
    .split('\n')
    .filter((l) => !/^(?:---|#{1,3}\s*(?:Source|Document|Chunk|Result|Doc)|\[\d+\])/i.test(l.trim()))
    .join(' ');
  const words = (body || text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const shingles = new Set<string>();
  for (const w of words) shingles.add(`w:${w}`);
  for (let i = 0; i <= words.length - 2; i++) {
    shingles.add(`b:${words[i]}_${words[i + 1]}`);
  }
  return shingles;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function splitChunks(raw: string): string[] {
  const bySeparator = raw.split(/\n(?=(?:---\s*(?:Chunk|Document|Source|Result|Passage)|#{1,3}\s*(?:Source|Document|Chunk|Result|Doc)\s*[:#]?\s*\d+|\[\d+\]\s*(?:Source|Title|URL|Doc):))/i);
  if (bySeparator.length >= 2) {
    return bySeparator.map((s) => s.trim()).filter(Boolean);
  }
  return raw
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * ChunkDedup — RAG & search-result deduplicator.
 * Uses normalized 3-gram Jaccard similarity clustering to fold near-duplicate
 * retrieved passages while retaining unique high-information chunks.
 */
export function runChunkDedup(raw: string, mode: CompressionMode): EngineSubResult {
  const chunks = splitChunks(raw);
  if (chunks.length < 2) {
    return {
      compressed: raw,
      preservedSignals: [],
      applied: false,
      detail: 'Fewer than 2 chunks detected; nothing to deduplicate.',
      skippedReason: 'Single chunk input',
    };
  }

  const threshold = mode === 'safe' ? 0.62 : mode === 'balanced' ? 0.42 : 0.28;
  const shingles = chunks.map((c) => buildShingles(c));
  const kept: Array<{ index: number; text: string; mergedFrom: number[] }> = [];
  const signals: PreservedSignal[] = [];

  for (let i = 0; i < chunks.length; i++) {
    let dupTarget: (typeof kept)[number] | null = null;
    let bestSim = 0;
    for (const existing of kept) {
      const sim = jaccard(shingles[i], shingles[existing.index]);
      if (sim >= threshold && sim > bestSim) {
        bestSim = sim;
        dupTarget = existing;
      }
    }

    if (dupTarget) {
      dupTarget.mergedFrom.push(i + 1);
      // Keep the longer/richer wording if substantially denser
      if (chunks[i].length > dupTarget.text.length * 1.15 && mode !== 'aggressive') {
        dupTarget.text = chunks[i];
      }
    } else {
      kept.push({ index: i, text: chunks[i], mergedFrom: [] });
      signals.push({
        kind: 'key-fact',
        label: `Unique chunk #${i + 1}`,
        excerpt: chunks[i].replace(/\n+/g, ' ').slice(0, 110),
      });
    }
  }

  const mergedCount = chunks.length - kept.length;
  const out: string[] = [
    `# [ChunkDedup] ${chunks.length} retrieved chunks → ${kept.length} unique (${mergedCount} near-duplicate${mergedCount === 1 ? '' : 's'} folded, threshold=${threshold})`,
  ];

  for (const k of kept) {
    const note =
      k.mergedFrom.length > 0
        ? `\n  ↳ [merged near-duplicates: chunk ${k.mergedFrom.map((n) => `#${n}`).join(', ')}]`
        : '';
    out.push(`\n${k.text}${note}`);
  }

  const compressed = out.join('\n').trim();
  if (mergedCount === 0 || compressed.length >= raw.length * 0.96) {
    return {
      compressed: raw,
      preservedSignals: signals.slice(0, 10),
      applied: false,
      detail: `All ${chunks.length} chunks were distinct below Jaccard threshold ${threshold}.`,
      skippedReason: 'No redundant chunks found',
    };
  }

  return {
    compressed,
    preservedSignals: signals.slice(0, 16),
    applied: true,
    detail: `ChunkDedup removed ${mergedCount} overlapping RAG chunk${mergedCount === 1 ? '' : 's'} using 3-gram Jaccard clustering.`,
  };
}
