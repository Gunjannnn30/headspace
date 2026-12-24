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
import { BarChart3, ExternalLink, Info, Play, TrendingDown } from 'lucide-react';
import {
  formatUsd,
  getModelPricing,
  measureCompression,
  MODEL_CATALOG,
  PRESET_SCENARIOS,
  PRICING_DISCLAIMER,
  PRICING_SNAPSHOT_DATE,
} from '../engine';
import type { CompressionMode } from '../engine';
import { Badge, StatCard } from './UiPrimitives';

const WARMUP_RUNS = 2;
const ITERATIONS = 9;

export function BenchmarksView({
  embedded = false,
  modelId,
  onModelChange,
  theme,
}: {
  embedded?: boolean;
  modelId: string;
  onModelChange: (id: string) => void;
  theme: 'dark' | 'light';
}) {
  const [mode, setMode] = useState<CompressionMode>('balanced');
  const [monthlyCalls, setMonthlyCalls] = useState(500_000);
  const [runCounter, setRunCounter] = useState(0);

  const model = getModelPricing(modelId);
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

  const benchData = useMemo(() => {
    void runCounter;
    return PRESET_SCENARIOS.map((preset) => {
      const { result: res, timing } = measureCompression(
        preset.payload,
        {
          mode,
          modelId,
          systemPrompt: preset.systemPrompt,
        },
        { warmupRuns: WARMUP_RUNS, iterations: ITERATIONS }
      );
      return {
        id: preset.id,
        name: preset.shortLabel,
        engine: res.engine,
        before: res.tokensBefore,
        after: res.tokensAfter,
        saved: res.tokensSaved,
        pct: res.compressionPct,
        medianMs: timing.medianMs,
        p95Ms: timing.p95Ms,
        savedPer1k: res.estimatedSavedPer1kUsd,
      };
    });
  }, [mode, modelId, runCounter]);

  const totals = useMemo(() => {
    const before = benchData.reduce((s, r) => s + r.before, 0);
    const after = benchData.reduce((s, r) => s + r.after, 0);
    const saved = before - after;
    const pct = before > 0 ? +((saved / before) * 100).toFixed(1) : 0;
    const avgMedianLatency =
      benchData.reduce((s, r) => s + r.medianMs, 0) / Math.max(1, benchData.length);
    const avgSavedPerCall = saved / Math.max(1, benchData.length);
    const monthlySavedUsd = ((avgSavedPerCall * monthlyCalls) / 1_000_000) * model.inputPerMillion;
    return { before, after, saved, pct, avgMedianLatency, avgSavedPerCall, monthlySavedUsd };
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
    <div className="hs-fade-in flex flex-col gap-4 min-w-0">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {!embedded && (
            <>
              <Badge tone="accent" className="mb-2">
                <BarChart3 className="h-3 w-3" aria-hidden="true" /> Executed Locally · Warm Median
              </Badge>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
                Speed Tests (Local Samples)
              </h1>
            </>
          )}
          <p className="mt-1 max-w-2xl text-xs text-[var(--hs-text-muted)]">
            Pick a mode and click <strong>Re-run</strong> to measure how tightly the browser-only
            trimmer shrinks 7 technical sample files ({WARMUP_RUNS} warm-up passes + median of{' '}
            {ITERATIONS} runs). No AI model is called here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:shrink-0">
          <div
            role="group"
            aria-label="Benchmark compression mode"
            className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-1"
          >
            {(['safe', 'balanced', 'aggressive'] as CompressionMode[]).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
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
          <label htmlFor="bench-model-select" className="sr-only">
            Model pricing profile
          </label>
          <select
            id="bench-model-select"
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
            <Play className="h-3.5 w-3.5" aria-hidden="true" /> Re-run
          </button>
        </div>
      </div>

      {/* Methodology & Assumptions Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--hs-text-muted)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hs-cyan)]" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="text-[var(--hs-text)]">Timing &amp; estimate methodology:</strong>{' '}
          Browser <code className="font-mono">performance.now()</code> values vary with CPU throttling,
          timer coarsening, and GC; Studio shows a single cold/render pass while this table reports a
          warm median of {ITERATIONS} runs. {PRICING_DISCLAIMER} Snapshot:{' '}
          <strong className="text-[var(--hs-text)]">{PRICING_SNAPSHOT_DATE}</strong>.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Suite Reduction (est.)"
          value={`${totals.pct}%`}
          sub={`${totals.before.toLocaleString()} → ${totals.after.toLocaleString()} total tok`}
          tone="accent"
          icon={<TrendingDown className="h-3.5 w-3.5 text-[var(--hs-accent)]" />}
        />
        <StatCard
          label="Avg Warm Median"
          value={`${totals.avgMedianLatency.toFixed(2)} ms`}
          sub={`${WARMUP_RUNS} warmup + ${ITERATIONS} runs each`}
          tone="cyan"
        />
        <StatCard
          label="Avg Saved / Call"
          value={`${Math.round(totals.avgSavedPerCall).toLocaleString()} tok`}
          sub={`Mode: ${mode} (heuristic)`}
        />
        <StatCard
          label="Est. Monthly Delta"
          value={formatUsd(totals.monthlySavedUsd)}
          sub={`Illustrative at ${(monthlyCalls / 1000).toLocaleString()}K calls`}
          tone="accent"
        />
      </div>

      {/* Volume Slider */}
      <div className="hs-card-flat flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <label htmlFor="bench-volume-slider" className="text-xs font-medium text-[var(--hs-text)]">
          Illustrative Monthly Request Volume:{' '}
          <span className="font-mono text-[var(--hs-accent)]">
            {monthlyCalls.toLocaleString()} calls/mo
          </span>
        </label>
        <input
          id="bench-volume-slider"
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
      <div className="grid gap-4 lg:grid-cols-2 min-w-0">
        <div className="hs-card min-w-0 p-4">
          <h2 className="mb-3 text-sm font-semibold text-[var(--hs-text)]">
            Estimated Tokens Before vs. After
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={benchData} margin={{ top: 8, right: 12, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={48}
                  tick={{ fill: axisTickColor, fontSize: 10.5 }}
                />
                <YAxis tick={{ fill: axisTickColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  isAnimationActive={false}
                  dataKey="before"
                  name="Raw Tokens (est.)"
                  fill="#64748b"
                  radius={[5, 5, 0, 0]}
                />
                <Bar
                  isAnimationActive={false}
                  dataKey="after"
                  name="Compressed Tokens (est.)"
                  fill={theme === 'light' ? '#059669' : '#00e5a3'}
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="hs-card min-w-0 p-4">
          <h2 className="mb-3 text-sm font-semibold text-[var(--hs-text)]">
            Illustrative Monthly Input Cost ({model.label})
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projectionData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="volume" tick={{ fill: axisTickColor, fontSize: 11 }} />
                <YAxis
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  tickFormatter={(v) => (v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`)}
                />
                <Tooltip formatter={(v: number) => `$${v.toLocaleString()}`} contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="baseline"
                  name="Baseline (illustrative)"
                  stroke={theme === 'light' ? '#e11d48' : '#fb7185'}
                  fill="rgba(251,113,133,0.16)"
                  strokeWidth={2}
                />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="compressed"
                  name="With Headspace (est.)"
                  stroke={theme === 'light' ? '#059669' : '#00e5a3'}
                  fill="rgba(0,229,163,0.2)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="hs-card overflow-hidden min-w-0">
        <div className="border-b border-[var(--hs-border)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--hs-text)]">
            Scenario Matrix ({mode} mode · warm median &amp; p95)
          </h2>
        </div>
        <div className="hs-scroller overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-[var(--hs-surface-elevated)] text-[11px] uppercase tracking-wider text-[var(--hs-text-dim)]">
              <tr>
                <th className="px-4 py-2.5">Scenario</th>
                <th className="px-4 py-2.5">Engine</th>
                <th className="px-4 py-2.5 text-right">Before</th>
                <th className="px-4 py-2.5 text-right">After</th>
                <th className="px-4 py-2.5 text-right">Saved</th>
                <th className="px-4 py-2.5 text-right">Median</th>
                <th className="px-4 py-2.5 text-right">p95</th>
                <th className="px-4 py-2.5 text-right">Est. / 1K</th>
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
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--hs-text)]">
                    {row.medianMs.toFixed(2)} ms
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--hs-text-muted)]">
                    {row.p95Ms.toFixed(2)} ms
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
      <div className="hs-card overflow-hidden min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hs-border)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--hs-text)]">
            Illustrative LLM List Pricing (USD per 1M tokens)
          </h2>
          <Badge tone="neutral">Snapshot: {PRICING_SNAPSHOT_DATE} · Verify with vendor</Badge>
        </div>
        <div className="hs-scroller overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[var(--hs-surface-elevated)] text-[11px] uppercase tracking-wider text-[var(--hs-text-dim)]">
              <tr>
                <th className="px-4 py-2.5">Model</th>
                <th className="px-4 py-2.5">Provider</th>
                <th className="px-4 py-2.5 text-right">Input</th>
                <th className="px-4 py-2.5 text-right">Cached Input</th>
                <th className="px-4 py-2.5 text-right">Output</th>
                <th className="px-4 py-2.5 text-right">Context</th>
                <th className="px-4 py-2.5 text-right">Source</th>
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
                  <td className="px-4 py-2 text-right">
                    <a
                      href={m.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--hs-cyan)] hover:underline"
                    >
                      Pricing <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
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
