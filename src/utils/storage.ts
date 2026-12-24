import { utf8ByteLength } from '../engine/tokenizer';

export interface StorageWriteResult {
  ok: boolean;
  savedCount: number;
  evictedCount: number;
  bytesUsed: number;
  error: string | null;
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name ?? '';
  const code = (err as { code?: number }).code;
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    code === 22 ||
    code === 1014
  );
}

/**
 * Writes an array of items (newest first) to localStorage with automatic
 * oldest-first eviction when browser storage quota is exceeded.
 * Returns exact outcome so the UI can warn the user instead of failing silently.
 */
export function saveListWithQuota<T>(
  key: string,
  items: T[],
  maxItems: number,
  storage: Pick<Storage, 'setItem'> | undefined = typeof localStorage !== 'undefined'
    ? localStorage
    : undefined
): StorageWriteResult {
  const capped = items.slice(0, maxItems);
  if (!storage) {
    return {
      ok: false,
      savedCount: 0,
      evictedCount: 0,
      bytesUsed: 0,
      error: 'Browser localStorage is unavailable in this environment.',
    };
  }

  let candidate = capped;
  let evictedCount = 0;

  while (true) {
    const serialized = JSON.stringify(candidate);
    try {
      storage.setItem(key, serialized);
      return {
        ok: true,
        savedCount: candidate.length,
        evictedCount,
        bytesUsed: utf8ByteLength(serialized),
        error:
          evictedCount > 0
            ? `Storage quota reached: evicted ${evictedCount} oldest item${evictedCount === 1 ? '' : 's'} to persist newer entries.`
            : null,
      };
    } catch (err) {
      if (isQuotaError(err) && candidate.length > 0) {
        candidate = candidate.slice(0, candidate.length - 1);
        evictedCount += 1;
        continue;
      }
      return {
        ok: false,
        savedCount: 0,
        evictedCount,
        bytesUsed: utf8ByteLength(serialized),
        error: isQuotaError(err)
          ? 'Browser localStorage quota exceeded — item could not be persisted locally.'
          : 'Could not write to browser localStorage (storage may be blocked or in private mode).',
      };
    }
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
