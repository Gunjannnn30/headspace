/**
 * Deterministic isomorphic fingerprint helper for Vault content-addressing.
 * Uses dual 32-bit FNV-1a + Murmur-style avalanche mixing to yield a compact
 * 16-hex checksum synchronously in both browsers and Node/serverless runtimes.
 */
export function computeFingerprint(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((h1 >>> 13) ^ (h1 << 7));
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  h1 ^= input.length;
  h1 = Math.imul(h1 ^ (h1 >>> 16), 0x85ebca6b);
  h1 = Math.imul(h1 ^ (h1 >>> 13), 0xc2b2ae35);
  h1 ^= h1 >>> 16;

  h2 ^= input.length * 31;
  h2 = Math.imul(h2 ^ (h2 >>> 15), 0x27d4eb2d);
  h2 ^= h2 >>> 16;

  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}`;
}

export function buildVaultRefId(input: string): string {
  return `hs_${computeFingerprint(input).slice(0, 10)}`;
}
