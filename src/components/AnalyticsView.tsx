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
import { Activity, AlertTriangle, Download } from 'lucide-react';
import { formatUsd, PRICING_SNAPSHOT_DATE } from '../engine';
import type { SessionHistoryItem } from '../engine';
import { Badge, ConfirmDeleteButton, StatCard } from './UiPrimitives';

export function AnalyticsView({
  embedded = false,
  history,
  onClearHistory,
  theme,
  storageWarning,
  onBackToShorten,
}: {
  embedded?: boolean;
  history: SessionHistoryItem[];
  onClearHistory: () => void;
  theme: 'dark' | 'light';
  storageWarning: string | null;
  onBackToShorten?: () => void;
}) {
  const stats = useMemo(() => {
    const runs = history.length;
    const totalSaved = history.reduce((s, r) => s + r.tokensSaved, 0);
    const totalBefore = history.reduce((s, r) => s + r.tokensBefore, 0);
    const avgPct = totalBefore > 0 ? +((totalSaved / totalBefore) * 100).toFixed(1) : 0;
    const avgLatency = runs > 0 ? history.reduce((s, r) => s + r.latencyMs, 0) / runs : 0;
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

  const tooltipStyle =
    theme === 'light'
      ? {
          backgroundColor: '#ffffff',
          borderColor: 'rgba(15,23,42,0.12)',
          borderRadius: '10px',
          fontSize: '12px',
          color: '#0f172a',
        }
      : {
          backgroundColor: '#0f151f',
          borderColor: 'rgba(255,255,255,0.12)',
          borderRadius: '10px',
          fontSize: '12px',
          color: '#f1f5f9',
        };
  const axisTickColor = theme === 'light' ? '#475569' : '#98a8be';
  const gridStroke = theme === 'light' ? 'rgba(15,23,42,0.08)' : 'rgba(148,163,184,0.14)';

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
    <div className="hs-fade-in flex flex-col gap-4 min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {!embedded && (
            <>
              <Badge tone="accent" className="mb-2">
                <Activity className="h-3 w-3" aria-hidden="true" /> Local-Only Telemetry
              </Badge>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
                History (Saved on This Device)
              </h1>
            </>
          )}
          <p className="mt-1 max-w-2xl text-xs text-[var(--hs-text-muted)]">
            Past comparisons saved with <strong>Save Copy</strong> in Shorten (stored privately in
            this browser, up to 100 items). Token and dollar figures are estimates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={handleExport}
            className="hs-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export Local JSON
          </button>
          <ConfirmDeleteButton
            label="Clear"
            confirmLabel="Confirm clear?"
            disabled={history.length === 0}
            onConfirm={onClearHistory}
            className="px-3 py-2"
          />
        </div>
      </div>

      {storageWarning && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--hs-amber)_35%,transparent)] bg-[var(--hs-amber-soft)] px-3.5 py-2 text-xs text-[var(--hs-amber)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{storageWarning}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Saved Runs" value={String(stats.runs)} sub="Stored locally in browser" />
        <StatCard
          label="Cumulative Saved (est.)"
          value={`${stats.totalSaved.toLocaleString()} tok`}
          sub={`${stats.avgPct}% weighted reduction`}
          tone="accent"
        />
        <StatCard
          label="Mean Single-Run Time"
          value={`${stats.avgLatency.toFixed(2)} ms`}
          sub="Browser timing (incl. JIT/GC)"
          tone="cyan"
        />
        <StatCard
          label="Summed Est. / 1K Calls"
          value={formatUsd(stats.totalSavedPer1k)}
          sub={`Illustrative (${PRICING_SNAPSHOT_DATE})`}
          tone="accent"
        />
      </div>

      {byEngine.length > 0 && (
        <div className="hs-card min-w-0 p-4">
          <h2 className="mb-3 text-sm font-semibold text-[var(--hs-text)]">
            Estimated Tokens Saved by Engine
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byEngine} margin={{ top: 6, right: 12, left: -10, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="engine" tick={{ fill: axisTickColor, fontSize: 11 }} />
                <YAxis tick={{ fill: axisTickColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  isAnimationActive={false}
                  dataKey="tokensSaved"
                  name="Tokens Saved (est.)"
                  fill={theme === 'light' ? '#0284c7' : '#38bdf8'}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="hs-card overflow-hidden min-w-0">
        <div className="border-b border-[var(--hs-border)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--hs-text)]">Local Run History</h2>
        </div>
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center text-xs text-[var(--hs-text-muted)]">
            <p>
              No runs saved yet. Paste a prompt in <strong>Shorten</strong> and click{' '}
              <strong>Save Copy</strong> to track your comparisons here.
            </p>
            {onBackToShorten && (
              <button
                type="button"
                onClick={onBackToShorten}
                className="hs-btn-primary px-3.5 py-2 text-xs font-semibold"
              >
                Go to Shorten
              </button>
            )}
          </div>
        ) : (
          <div className="hs-scroller overflow-x-auto">
            <table className="w-full min-w-[660px] text-left text-xs">
              <thead className="bg-[var(--hs-surface-elevated)] text-[11px] uppercase tracking-wider text-[var(--hs-text-dim)]">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Label</th>
                  <th className="px-4 py-2.5">Engine</th>
                  <th className="px-4 py-2.5">Mode</th>
                  <th className="px-4 py-2.5 text-right">Before → After (est.)</th>
                  <th className="px-4 py-2.5 text-right">Saved</th>
                  <th className="px-4 py-2.5 text-right">Local Vault Ref</th>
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
