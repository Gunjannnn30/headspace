import { useCallback, useEffect, useRef, useState } from 'react';

export type ApiHealthStatus = 'checking' | 'online' | 'offline';

export interface ApiHealthState {
  status: ApiHealthStatus;
  latencyMs: number | null;
  lastCheckedAt: string | null;
  error: string | null;
  version: string | null;
  recheck: () => void;
}

const TIMEOUT_MS = 5000;

/**
 * Probes GET /api/health to track remote serverless API availability
 * separately from the zero-network local browser compression engine.
 */
export function useApiHealth(): ApiHealthState {
  const [status, setStatus] = useState<ApiHealthStatus>('checking');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const runCheck = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus('checking');
    setError(null);
    const start = performance.now();
    const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const res = await fetch('/api/health', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      const elapsed = +(performance.now() - start).toFixed(0);
      if (!res.ok) {
        setStatus('offline');
        setLatencyMs(elapsed);
        setError(`HTTP ${res.status}`);
        setVersion(null);
        setLastCheckedAt(new Date().toISOString());
        return;
      }

      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        // Vite dev server returns index.html SPA fallback for unknown /api/* routes.
        setStatus('offline');
        setLatencyMs(elapsed);
        setError('Endpoint unavailable (non-JSON response — local dev server?)');
        setVersion(null);
        setLastCheckedAt(new Date().toISOString());
        return;
      }

      const data = (await res.json()) as { service?: string; status?: string; version?: string };
      if (data.status === 'healthy' && data.service === 'headspace-ai') {
        setStatus('online');
        setLatencyMs(elapsed);
        setVersion(data.version ?? null);
        setError(null);
      } else {
        setStatus('offline');
        setLatencyMs(elapsed);
        setError('Unexpected health response');
        setVersion(null);
      }
      setLastCheckedAt(new Date().toISOString());
    } catch (err) {
      if (controller.signal.aborted && abortRef.current !== controller) return;
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      setStatus('offline');
      setLatencyMs(null);
      setVersion(null);
      setError(
        isTimeout
          ? 'Health check timed out (5s)'
          : 'Unreachable (offline or blocked)'
      );
      setLastCheckedAt(new Date().toISOString());
    } finally {
      window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    void runCheck();
    return () => {
      abortRef.current?.abort();
    };
  }, [runCheck]);

  return { status, latencyMs, lastCheckedAt, error, version, recheck: runCheck };
}
