import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Play, TrendingDown } from 'lucide-react';
import {
  compress,
  formatUsd,
  getModelPricing,
  MODEL_CATALOG,
  PRESET_SCENARIOS,
} from '../engine';
import type { CompressionMode } from '../engine';
import { Badge, StatCard } from './UiPrimitives';

export function BenchmarksView({
  modelId,
  onModelChange,
}: {
  modelId: string;
  onModelChange: (id: string) => void;
}) {
  const [mode, setMode] = useState<CompressionMode>('balanced');
  const [monthlyCalls, setMonthlyCalls] = useState(500_000);
  const [runCounter, setRunCounter] = useState(0);

  const model = getModelPricing(modelId);

  const benchData = useMemo(() => {
    void runCounter;
    return PRESET_SCENARIOS.map((preset) => {
      const res = compress(preset.payload, {
        mode,
        modelId,
        systemPrompt: preset.systemPrompt,
      });
      return {
        id: preset.id,
        name: preset.shortLabel,
        engine: res.engine,
        before: res.tokensBefore,
        after: res.tokensAfter,
        saved: res.tokensSaved,
        pct: res.compressionPct,
        latencyMs: res.latencyMs,
        savedPer1k: res.estimatedSavedPer1kUsd,
      };
    });
  }, [mode, modelId, runCounter]);

  const totals = useMemo(() => {
    const before = benchData.reduce((s, r) => s + r.before, 0);
    const after = benchData.reduce((s, r) => s + r.after, 0);
    const saved = before - after;
    const pct = before > 0 ? +((saved / before) * 100).toFixed(1) : 0;
    const avgLatency =
      benchData.reduce((s, r) => s + r.latencyMs, 0) / Math.max(1, benchData.length);
    const avgSavedPerCall = saved / Math.max(1, benchData.length);
    const monthlySavedUsd = ((avgSavedPerCall * monthlyCalls) / 1_000_000) * model.inputPerMillion;
    return { before, after, saved, pct, avgLatency, avgSavedPerCall, monthlySavedUsd };
  }, [benchData, monthlyCalls, model.inputPerMillion]);

  const projectionData = useMemo(() => {
    const volumes = [10_000, 100_000, 500_000, 1_000_000, 5_000_000, 10_000_000];
    return volumes.map((vol) => {
      const avgBefore = totals.before / Math.max(1, benchData.length);
      const avgAfter = totals.after / Math.max(1, benchData.length);
      return {
        volume: vol >= 1_000_000 ? `${vol / 1_000_000}M` : `${vol / 1_000}K`,
        baseline: +(((avgBefore * vol) / 1_000_000) * model.inputPerMillion).toFixed(2),
        compressed: +(((avgAfter * vol) / 1_000_000) * model.inputPerMillion).toFixed(2),
      };
    });
  }, [totals, benchData.length, model.inputPerMillion]);

  return (
    <div className="hs-fade-in flex flex-col gap-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <Badge tone="accent" className="mb-2">
            <BarChart3 className="h-3 w-3" /> Executed Live In-Browser
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
            Live Benchmarks & Cost Model
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
            Zero mocked numbers — every bar and millisecond below is computed live by running the
            shipped Headspace TypeScript engine across all 7 workloads in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:shrink-0">
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-1">
            {(['safe', 'balanced', 'aggressive'] as CompressionMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                  mode === m
                    ? 'bg-[var(--hs-accent)] text-[var(--hs-accent-ink)]'
                    : 'text-[var(--hs-text-muted)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <select
            value={modelId}
            onChange={(e) => onModelChange(e.target.value)}
            className="hs-input px-2.5 py-2 text-xs"
          >
            {MODEL_CATALOG.map((m) => (
              <option key={m.id} value={m.id}>
                {m.provider} · {m.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setRunCounter((c) => c + 1)}
            className="hs-btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" /> Re-run
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Suite Reduction"
          value={`${totals.pct}%`}
          sub={`${totals.before.toLocaleString()} → ${totals.after.toLocaleString()} total tok`}
          tone="accent"
          icon={<TrendingDown className="h-3.5 w-3.5 text-[var(--hs-accent)]" />}
        />
        <StatCard
          label="Mean Latency"
          value={`${totals.avgLatency.toFixed(2)} ms`}
          sub="Per payload, single thread"
          tone="cyan"
        />
        <StatCard
          label="Avg Saved / Call"
          value={`${Math.round(totals.avgSavedPerCall).toLocaleString()} tok`}
          sub={`Mode: ${mode}`}
        />
        <StatCard
          label={`Est. Monthly Saved`}
          value={formatUsd(totals.monthlySavedUsd)}
          sub={`At ${(monthlyCalls / 1000).toLocaleString()}K calls · ${model.label}`}
          tone="accent"
        />
      </div>

      {/* Volume Slider */}
      <div className="hs-card-flat flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs font-medium text-[var(--hs-text)]">
          Monthly Agent Request Volume:{' '}
          <span className="font-mono text-[var(--hs-accent)]">
            {monthlyCalls.toLocaleString()} calls/mo
          </span>
        </div>
        <input
          type="range"
          min={50_000}
          max={5_000_000}
          step={50_000}
          value={monthlyCalls}
          onChange={(e) => setMonthlyCalls(Number(e.target.value))}
          className="accent-emerald w-full sm:w-72"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="hs-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-[var(--hs-text)]">
            Tokens Before vs. After by Workload
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={benchData} margin={{ top: 8, right: 12, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                <XAxis
                  dataKey="name"
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={48}
                  tick={{ fill: '#94a3b8', fontSize: 10.5 }}
                />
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
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="before" name="Raw Tokens" fill="#475569" radius={[5, 5, 0, 0]} />
                <Bar dataKey="after" name="Compressed Tokens" fill="#00e5a3" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="hs-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-[var(--hs-text)]">
            Projected Monthly Input Cost ({model.label})
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projectionData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                <XAxis dataKey="volume" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  formatter={(v: number) => `$${v.toLocaleString()}`}
                  contentStyle={{
                    backgroundColor: '#0f151f',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f0f4f8',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area
                  type="monotone"
                  dataKey="baseline"
                  name="Baseline Input Cost"
                  stroke="#fb7185"
                  fill="rgba(251,113,133,0.16)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="compressed"
                  name="With Headspace"
                  stroke="#00e5a3"
                  fill="rgba(0,229,163,0.2)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="hs-card overflow-hidden">
        <div className="border-b border-[var(--hs-border)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--hs-text)]">
            Reproducible Scenario Matrix ({mode} mode)
          </h2>
        </div>
        <div className="hs-scroller overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--hs-surface-elevated)] text-[11px] uppercase tracking-wider text-[var(--hs-text-dim)]">
              <tr>
                <th className="px-4 py-2.5">Scenario</th>
                <th className="px-4 py-2.5">Engine</th>
                <th className="px-4 py-2.5 text-right">Before</th>
                <th className="px-4 py-2.5 text-right">After</th>
                <th className="px-4 py-2.5 text-right">Saved</th>
                <th className="px-4 py-2.5 text-right">Latency</th>
                <th className="px-4 py-2.5 text-right">Saved / 1K</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hs-border)]">
              {benchData.map((row) => (
                <tr key={row.id} className="hover:bg-[var(--hs-surface-hover)]">
                  <td className="px-4 py-2.5 font-medium text-[var(--hs-text)]">{row.name}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone="cyan">{row.engine}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--hs-text-muted)]">
                    {row.before.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--hs-text)]">
                    {row.after.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[var(--hs-accent)]">
                    {row.pct}%
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--hs-text-muted)]">
                    {row.latencyMs.toFixed(2)} ms
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--hs-text)]">
                    {formatUsd(row.savedPer1k)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Model Pricing Table */}
      <div className="hs-card overflow-hidden">
        <div className="border-b border-[var(--hs-border)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--hs-text)]">
            LLM Pricing Reference (per 1M tokens)
          </h2>
        </div>
        <div className="hs-scroller overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--hs-surface-elevated)] text-[11px] uppercase tracking-wider text-[var(--hs-text-dim)]">
              <tr>
                <th className="px-4 py-2.5">Model</th>
                <th className="px-4 py-2.5">Provider</th>
                <th className="px-4 py-2.5 text-right">Input</th>
                <th className="px-4 py-2.5 text-right">Cached Input</th>
                <th className="px-4 py-2.5 text-right">Output</th>
                <th className="px-4 py-2.5 text-right">Context</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hs-border)]">
              {MODEL_CATALOG.map((m) => (
                <tr
                  key={m.id}
                  className={
                    m.id === modelId
                      ? 'bg-[var(--hs-accent-soft)]'
                      : 'hover:bg-[var(--hs-surface-hover)]'
                  }
                >
                  <td className="px-4 py-2 font-medium text-[var(--hs-text)]">{m.label}</td>
                  <td className="px-4 py-2 text-[var(--hs-text-muted)]">{m.provider}</td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums">
                    ${m.inputPerMillion.toFixed(2)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums text-[var(--hs-accent)]">
                    ${m.cachedInputPerMillion.toFixed(3)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums text-[var(--hs-amber)]">
                    ${m.outputPerMillion.toFixed(2)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums text-[var(--hs-text-muted)]">
                    {(m.contextWindow / 1000).toLocaleString()}K
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
