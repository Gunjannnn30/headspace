import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Download, Trash2 } from 'lucide-react';
import { formatUsd } from '../engine';
import type { SessionHistoryItem } from '../engine';
import { Badge, StatCard } from './UiPrimitives';

export function AnalyticsView({
  history,
  onClearHistory,
}: {
  history: SessionHistoryItem[];
  onClearHistory: () => void;
}) {
  const stats = useMemo(() => {
    const runs = history.length;
    const totalSaved = history.reduce((s, r) => s + r.tokensSaved, 0);
    const totalBefore = history.reduce((s, r) => s + r.tokensBefore, 0);
    const avgPct = totalBefore > 0 ? +((totalSaved / totalBefore) * 100).toFixed(1) : 0;
    const avgLatency =
      runs > 0 ? history.reduce((s, r) => s + r.latencyMs, 0) / runs : 0;
    const totalSavedPer1k = history.reduce((s, r) => s + r.savedUsdPer1k, 0);
    return { runs, totalSaved, avgPct, avgLatency, totalSavedPer1k };
  }, [history]);

  const byEngine = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of history) {
      map.set(item.engine, (map.get(item.engine) ?? 0) + item.tokensSaved);
    }
    return [...map.entries()].map(([engine, tokensSaved]) => ({ engine, tokensSaved }));
  }, [history]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(history, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'headspace-session-analytics.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="hs-fade-in flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge tone="accent" className="mb-2">
            <Activity className="h-3 w-3" /> Local Persistent Telemetry
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
            Savings Analytics Ledger
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
            Tracks every run you log from the Studio tab inside your browser’s{' '}
            <code className="font-mono">localStorage</code> — exportable as JSON at any time.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={handleExport}
            className="hs-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
          <button
            type="button"
            disabled={history.length === 0}
            onClick={onClearHistory}
            className="hs-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[var(--hs-rose)] disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Logged Runs" value={String(stats.runs)} sub="Saved locally" />
        <StatCard
          label="Cumulative Saved"
          value={`${stats.totalSaved.toLocaleString()} tok`}
          sub={`${stats.avgPct}% weighted reduction`}
          tone="accent"
        />
        <StatCard
          label="Mean Latency"
          value={`${stats.avgLatency.toFixed(2)} ms`}
          sub="In-browser execution"
          tone="cyan"
        />
        <StatCard
          label="Combined / 1K Calls"
          value={formatUsd(stats.totalSavedPer1k)}
          sub="Summed across logged runs"
          tone="accent"
        />
      </div>

      {byEngine.length > 0 && (
        <div className="hs-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-[var(--hs-text)]">
            Tokens Saved by Engine
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byEngine} margin={{ top: 6, right: 12, left: -10, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                <XAxis dataKey="engine" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f151f',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f0f4f8',
                  }}
                />
                <Bar dataKey="tokensSaved" name="Tokens Saved" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="hs-card overflow-hidden">
        <div className="border-b border-[var(--hs-border)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--hs-text)]">Run History</h2>
        </div>
        {history.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--hs-text-muted)]">
            No runs logged yet. Click <strong>Log Run to Analytics</strong> in the Studio view to
            record compression snapshots.
          </div>
        ) : (
          <div className="hs-scroller overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--hs-surface-elevated)] text-[11px] uppercase tracking-wider text-[var(--hs-text-dim)]">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Label</th>
                  <th className="px-4 py-2.5">Engine</th>
                  <th className="px-4 py-2.5">Mode</th>
                  <th className="px-4 py-2.5 text-right">Before → After</th>
                  <th className="px-4 py-2.5 text-right">Saved</th>
                  <th className="px-4 py-2.5 text-right">Vault Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hs-border)]">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--hs-surface-hover)]">
                    <td className="px-4 py-2.5 text-[var(--hs-text-dim)] whitespace-nowrap">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[var(--hs-text)]">{item.label}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone="cyan">{item.engine}</Badge>
                    </td>
                    <td className="px-4 py-2.5 capitalize text-[var(--hs-text-muted)]">
                      {item.mode}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--hs-text-muted)]">
                      {item.tokensBefore.toLocaleString()} → {item.tokensAfter.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[var(--hs-accent)]">
                      {item.compressionPct}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[var(--hs-cyan)]">
                      {item.vaultRefId ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
