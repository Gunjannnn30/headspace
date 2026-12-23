import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Lock,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { analyzeCacheAlignment, formatUsd, MODEL_CATALOG } from '../engine';
import { Badge, StatCard } from './UiPrimitives';

const DIRTY_PROMPT = `You are a senior distributed systems SRE agent. Always cite exact line numbers, preserve stack traces verbatim, and return concise root-cause hypotheses with remediation steps.

Runtime Context:
Request generated at 2026-12-24T02:15:30Z
req_id=8f4a21c0-9b3e-4d1a-a720-5c11f90e8b12
current time: 02:15:30 UTC

Tool Contract:
- Never fabricate metrics or hostnames.
- If compressed logs omit context, invoke headspace_retrieve(refId).
- Prefer patch diffs over full file rewrites.
- Validate all SQL migrations for lock risk before recommending execution.`;

const CLEAN_PROMPT = `You are a senior distributed systems SRE agent. Always cite exact line numbers, preserve stack traces verbatim, and return concise root-cause hypotheses with remediation steps.

Tool Contract:
- Never fabricate metrics or hostnames.
- If compressed logs omit context, invoke headspace_retrieve(refId).
- Prefer patch diffs over full file rewrites.
- Validate all SQL migrations for lock risk before recommending execution.`;

export function CacheAlignerView({
  modelId,
  onModelChange,
}: {
  modelId: string;
  onModelChange: (id: string) => void;
}) {
  const [systemPrompt, setSystemPrompt] = useState(DIRTY_PROMPT);
  const report = analyzeCacheAlignment(systemPrompt, modelId);

  const safePrefix =
    report.bustByteOffset !== null ? systemPrompt.slice(0, report.bustByteOffset) : systemPrompt;
  const bustedSuffix =
    report.bustByteOffset !== null ? systemPrompt.slice(report.bustByteOffset) : '';

  const injectTimestamp = () => {
    setSystemPrompt(
      (prev) => `${prev}\nRequest ID: ${crypto.randomUUID()} at ${new Date().toISOString()}`
    );
  };

  return (
    <div className="hs-fade-in flex flex-col gap-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <Badge tone={report.isStable ? 'accent' : 'amber'} className="mb-2">
            {report.isStable ? (
              <>
                <ShieldCheck className="h-3 w-3" /> Prefix Stable
              </>
            ) : (
              <>
                <AlertTriangle className="h-3 w-3" /> Cache Bust Detected
              </>
            )}
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
            KV-Cache Alignment & Live-Zone Simulator
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
            LLM providers discount cached prefix tokens by 50%–90% — unless a single timestamp or
            UUID mutates near the top of your prompt. Audit volatility without rewriting instructions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap xl:shrink-0">
          <select
            value={modelId}
            onChange={(e) => onModelChange(e.target.value)}
            className="hs-input px-2.5 py-2 text-xs"
          >
            {MODEL_CATALOG.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} (cached ${m.cachedInputPerMillion}/M)
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={injectTimestamp}
            className="hs-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap"
          >
            <Flame className="h-3.5 w-3.5 text-[var(--hs-rose)]" /> Inject ID
          </button>
          <button
            type="button"
            onClick={() => setSystemPrompt(CLEAN_PROMPT)}
            className="hs-btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap"
          >
            <Wand2 className="h-3.5 w-3.5" /> Clean Prefix
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Cache Hit Likelihood"
          value={`${Math.round(report.cacheHitProbability * 100)}%`}
          sub={report.isStable ? 'Byte-identical prefix' : 'Invalidated by volatile token'}
          tone={report.isStable ? 'accent' : 'rose'}
        />
        <StatCard
          label="Bust Byte Offset"
          value={report.bustByteOffset === null ? 'None' : `Byte ${report.bustByteOffset}`}
          sub={
            report.bustByteOffset === null
              ? 'Full prefix eligible for caching'
              : `${systemPrompt.length - report.bustByteOffset} chars invalidated after offset`
          }
          tone={report.bustByteOffset === null ? 'cyan' : 'amber'}
        />
        <StatCard
          label="Prefix Size"
          value={`${report.frozenPrefixTokens} tok`}
          sub={`${report.frozenPrefixChars} characters`}
        />
        <StatCard
          label="Waste / 100K Calls"
          value={formatUsd(report.estimatedWastePerCallUsd * 100_000)}
          sub="Penalty from uncached recompute"
          tone={report.estimatedWastePerCallUsd > 0 ? 'rose' : 'accent'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Editable System Prompt */}
        <section className="hs-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--hs-text)]">
              System Prompt (Frozen Prefix Zone)
            </h2>
            <Badge tone="neutral">Edit live</Badge>
          </div>
          <textarea
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            spellCheck={false}
            className="hs-input hs-scroller h-64 w-full resize-none p-3.5 font-mono text-xs leading-relaxed"
          />
          <div className="rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-3">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
              Live Prefix Byte-Map
            </div>
            <pre className="hs-scroller max-h-40 overflow-auto font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words">
              <span className="bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]">
                {safePrefix}
              </span>
              {bustedSuffix && (
                <span className="bg-[var(--hs-rose-soft)] text-[var(--hs-rose)]">
                  {bustedSuffix}
                </span>
              )}
            </pre>
          </div>
        </section>

        {/* Findings & Live-Zone Diagram */}
        <section className="flex flex-col gap-4">
          <div className="hs-card flex flex-col gap-3 p-4">
            <h2 className="text-sm font-semibold text-[var(--hs-text)]">
              Volatility Findings ({report.issues.length})
            </h2>
            {report.issues.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)] p-4 text-xs text-[var(--hs-accent)]">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <div>
                  <div className="font-semibold">Zero cache-busting tokens detected</div>
                  <div className="opacity-85">
                    Every byte in this prefix is deterministic and safe for long-lived KV caching.
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {report.issues.map((issue) => (
                  <div key={issue.id} className="hs-panel flex flex-col gap-1.5 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone={issue.severity === 'high' ? 'rose' : 'amber'}>
                        {issue.category.toUpperCase()} · {issue.severity}
                      </Badge>
                      <span className="font-mono text-[11px] text-[var(--hs-text-dim)]">
                        offset {issue.byteOffset}
                      </span>
                    </div>
                    <code className="block truncate rounded bg-[var(--hs-code-bg)] px-2 py-1 text-[11px] text-[var(--hs-rose)]">
                      {issue.match}
                    </code>
                    <p className="text-xs text-[var(--hs-text-muted)]">{issue.description}</p>
                    <p className="text-[11px] text-[var(--hs-accent)]">
                      Fix: {issue.recommendation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live-Zone Architecture Card */}
          <div className="hs-card-flat flex flex-col gap-2.5 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
              Live-Zone Conversation Layout
            </h3>
            <div className="flex items-center gap-3 rounded-lg border border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)] px-3 py-2 text-xs">
              <Lock className="h-4 w-4 text-[var(--hs-accent)]" />
              <div className="flex-1">
                <div className="font-semibold text-[var(--hs-accent)]">Turns 1–3 · Frozen Prefix</div>
                <div className="text-[11px] text-[var(--hs-text-muted)]">
                  Never re-compressed. Byte-identical for 50–90% provider KV-cache hit.
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-lg border border-[color-mix(in_srgb,var(--hs-cyan)_35%,transparent)] bg-[var(--hs-cyan-soft)] px-3 py-2 text-xs">
              <Flame className="h-4 w-4 text-[var(--hs-cyan)]" />
              <div className="flex-1">
                <div className="font-semibold text-[var(--hs-cyan)]">Turn 4 · Live Zone (Compressed)</div>
                <div className="text-[11px] text-[var(--hs-text-muted)]">
                  New tool outputs, logs, and JSON arrays compressed here before dispatch.
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
