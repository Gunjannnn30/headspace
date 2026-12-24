import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Cpu,
  Database,
  GitBranch,
  Loader2,
  Play,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { PRESET_SCENARIOS } from '../engine';
import type { ApiHealthState } from '../hooks/useApiHealth';
import { Badge, CopyButton } from './UiPrimitives';

const PIPELINE_STAGES = [
  {
    id: 'ingest',
    title: '1. Input Received',
    module: 'src/engine/tokenizer.ts',
    complexity: 'O(n)',
    summary:
      'Normalizes incoming tool output and estimates token footprint via a deterministic BPE-calibrated regex lexer tuned per model family.',
    invariant: 'Zero network calls. Exec-loop scanning avoids large intermediate arrays on 100K+ logs.',
  },
  {
    id: 'cache',
    title: '2. CacheAligner',
    module: 'src/engine/cacheAligner.ts',
    complexity: 'O(m)',
    summary:
      'Scans the frozen system prefix for dynamic ISO timestamps, UUIDs, request IDs, or counters that silently bust provider KV-cache prefixes.',
    invariant: 'Read-only audit: never mutates the system prompt or breaks intentional prompt instructions.',
  },
  {
    id: 'router',
    title: '3. ContentRouter',
    module: 'src/engine/detector.ts',
    complexity: 'O(n)',
    summary:
      'Multi-signal classifier detects unified diffs, valid JSON, JSONL streams, server logs, RAG chunk separators, source code, mixed turns, or natural prose.',
    invariant: 'Deterministic confidence score with manual override option via forceKind.',
  },
  {
    id: 'engines',
    title: '4. Specialist Engines',
    module: 'arrayForge / logSift / syntaxFold / patchTrim / chunkDedup / proseDistill',
    complexity: 'O(n log n) worst-case',
    summary:
      'Applies structural/statistical compression tailored to the detected content type. Mixed turns are segmented and routed independently.',
    invariant: 'Designed to keep FATAL/ERROR/stack traces, HTTP 5xx, outliers, signatures, and +/- diff edits verbatim; cannot guarantee full meaning preservation for every input.',
  },
  {
    id: 'vault',
    title: '5. Vault (CCR)',
    module: 'src/engine/hash.ts',
    complexity: 'O(n)',
    summary:
      'Indexes the unmodified raw payload under a content-addressed hs_... reference ID with dual 32-bit FNV-1a/avalanche checksum verification.',
    invariant: 'Originals can be kept in your local Vault (max 25 entries in browser storage; oldest evicted if full) so you can inspect or restore full text.',
  },
  {
    id: 'shaper',
    title: '6. OutputShaper',
    module: 'src/engine/outputShaper.ts',
    complexity: 'O(1)',
    summary:
      'Optionally appends a concise L1/L2/L3 verbosity directive strictly at the tail of the system prompt to reduce expensive generated output tokens.',
    invariant: 'Cache-safe tail placement keeps earlier KV-cache prefix tokens warm.',
  },
];

type ApiTestCase = 'sre' | 'empty' | 'oversized';

export function ArchitectureView({ apiHealth }: { apiHealth: ApiHealthState }) {
  const [selectedStage, setSelectedStage] = useState(PIPELINE_STAGES[3].id);
  const [testCase, setTestCase] = useState<ApiTestCase>('sre');
  const [apiTesting, setApiTesting] = useState(false);
  const [apiResponse, setApiResponse] = useState<string>('');
  const [apiStatus, setApiStatus] = useState<number | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const stage = PIPELINE_STAGES.find((s) => s.id === selectedStage) ?? PIPELINE_STAGES[0];

  const handleTestLiveApi = async () => {
    setApiTesting(true);
    setApiResponse('');
    setApiStatus(null);
    setApiError(null);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);

    try {
      const payload =
        testCase === 'empty'
          ? { input: '', mode: 'balanced' }
          : testCase === 'oversized'
            ? { input: 'x'.repeat(500_050), mode: 'balanced' }
            : {
                input: PRESET_SCENARIOS[0].payload,
                mode: 'balanced',
                modelId: 'gpt-4o',
                outputShaper: true,
              };

      const res = await fetch('/api/compress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      setApiStatus(res.status);
      const contentType = res.headers.get('content-type') ?? '';
      const text = await res.text();
      if (!contentType.includes('application/json')) {
        setApiError(
          'Received non-JSON response. Local Vite dev server does not serve /api/* serverless functions — deploy to Vercel or run `vercel dev`.'
        );
        setApiResponse(text.slice(0, 260));
        return;
      }

      const parsed = JSON.parse(text);
      if (!res.ok) {
        setApiError(`Server returned HTTP ${res.status} (expected for validation/limit tests).`);
      }
      setApiResponse(JSON.stringify(parsed, null, 2));
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      setApiError(
        isTimeout
          ? 'Request timed out after 8s.'
          : `Request failed: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      window.clearTimeout(timer);
      setApiTesting(false);
    }
  };

  return (
    <div className="hs-fade-in flex flex-col gap-5 min-w-0">
      <div>
        <Badge tone="cyan" className="mb-2">
          <Workflow className="h-3 w-3" aria-hidden="true" /> System Design &amp; Remote API
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
          How It Works &amp; Optional Web API
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
          Headspace runs the same rule-based text-shortening code inside this browser and on an
          optional <strong>API</strong> (a web address other apps can send text to automatically).
          It never calls an AI model, and compression cannot guarantee every nuance survives —
          always review important outputs.
        </p>
      </div>

      {/* Interactive Flow Strip */}
      <div className="hs-card p-4 sm:p-5 min-w-0">
        <div
          className="mb-4 flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Pipeline stages"
        >
          {PIPELINE_STAGES.map((st, idx) => (
            <div key={st.id} className="flex items-center gap-2">
              <button
                type="button"
                role="tab"
                aria-selected={selectedStage === st.id}
                onClick={() => setSelectedStage(st.id)}
                className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  selectedStage === st.id
                    ? 'border-[var(--hs-accent)] bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                    : 'border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] text-[var(--hs-text-muted)] hover:text-[var(--hs-text)]'
                }`}
              >
                {st.title}
              </button>
              {idx < PIPELINE_STAGES.length - 1 && (
                <ArrowRight
                  className="hidden h-3.5 w-3.5 text-[var(--hs-text-dim)] sm:block"
                  aria-hidden="true"
                />
              )}
            </div>
          ))}
        </div>

        <div className="hs-panel grid gap-4 p-4 md:grid-cols-3">
          <div className="md:col-span-2 min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[var(--hs-text)]">{stage.title}</h2>
              <Badge tone="cyan">{stage.complexity}</Badge>
            </div>
            <p className="text-sm leading-relaxed text-[var(--hs-text-muted)]">{stage.summary}</p>
            <div className="mt-3 rounded-lg border border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)] px-3 py-2 text-xs text-[var(--hs-accent)]">
              <strong>Preservation Invariant:</strong> {stage.invariant}
            </div>
          </div>
          <div className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-3 min-w-0">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
                Source Module(s)
              </div>
              <code className="mt-1 block break-words text-xs text-[var(--hs-cyan)]">
                {stage.module}
              </code>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[var(--hs-text-muted)]">
              <Shield className="h-3.5 w-3.5 shrink-0 text-[var(--hs-accent)]" aria-hidden="true" />
              Deterministic &amp; isomorphic
            </div>
          </div>
        </div>
      </div>

      {/* Engine Cards Grid */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[
          {
            name: 'ArrayForge',
            kind: 'JSON Arrays & Objects',
            desc: 'Extracts shared constant keys, computes mean/std/IQR numeric fences, and preserves first/last boundaries, errors, and statistical outliers.',
            icon: <Database className="h-4 w-4 text-[var(--hs-accent)]" aria-hidden="true" />,
          },
          {
            name: 'LogSift',
            kind: 'Logs & JSONL Streams',
            desc: 'Normalizes repeating INFO/DEBUG templates with exact counts & true chronological min → max windows while keeping WARN/ERROR/FATAL lines verbatim.',
            icon: <Cpu className="h-4 w-4 text-[var(--hs-rose)]" aria-hidden="true" />,
          },
          {
            name: 'SyntaxFold',
            kind: 'TS / JS / Python / Go / Rust',
            desc: 'Preserves imports, exports, interfaces, type aliases, signatures, and throw/catch lines while folding verbose method bodies.',
            icon: <GitBranch className="h-4 w-4 text-[var(--hs-cyan)]" aria-hidden="true" />,
          },
          {
            name: 'PatchTrim',
            kind: 'Unified Git Diffs',
            desc: 'Retains file headers, hunk ranges, and every +/- edit verbatim while collapsing long unchanged context runs.',
            icon: <Workflow className="h-4 w-4 text-[var(--hs-amber)]" aria-hidden="true" />,
          },
          {
            name: 'ChunkDedup',
            kind: 'RAG & Search Results',
            desc: 'Hybrid unigram + bigram Jaccard similarity clustering collapses overlapping retrieved passages without losing unique facts.',
            icon: <Sparkles className="h-4 w-4 text-[var(--hs-accent)]" aria-hidden="true" />,
          },
          {
            name: 'ProseDistill',
            kind: 'Long Natural Language',
            desc: 'Applies a strict word-count safety floor so short prompts stay byte-identical; trims filler phrases and duplicates on long text.',
            icon: <Shield className="h-4 w-4 text-[var(--hs-cyan)]" aria-hidden="true" />,
          },
        ].map((eng) => (
          <div key={eng.name} className="hs-card-flat flex flex-col gap-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-[var(--hs-text)]">
                {eng.icon}
                <span>{eng.name}</span>
              </div>
              <Badge tone="neutral">{eng.kind}</Badge>
            </div>
            <p className="text-xs leading-relaxed text-[var(--hs-text-muted)]">{eng.desc}</p>
          </div>
        ))}
      </div>

      {/* Remote Serverless Endpoint Health & Tester */}
      <div className="hs-card flex flex-col gap-3 p-4 sm:p-5 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--hs-text)]">
                <Send className="h-4 w-4 text-[var(--hs-accent)]" aria-hidden="true" />
                Remote Serverless API Tester
              </h2>
              <Badge
                tone={
                  apiHealth.status === 'online'
                    ? 'accent'
                    : apiHealth.status === 'checking'
                      ? 'cyan'
                      : 'rose'
                }
              >
                {apiHealth.status === 'online'
                  ? `API online${apiHealth.latencyMs !== null ? ` (${apiHealth.latencyMs} ms)` : ''}`
                  : apiHealth.status === 'checking'
                    ? 'Checking /api/health…'
                    : 'API offline'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-[var(--hs-text-muted)]">
              Separate from the local browser studio. Probes <code className="font-mono">POST /api/compress</code>{' '}
              (500,000 UTF-8 byte cap).
              {apiHealth.error && (
                <span className="ml-1 text-[var(--hs-rose)]">Last probe: {apiHealth.error}.</span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={apiHealth.recheck}
            disabled={apiHealth.status === 'checking'}
            className="hs-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${apiHealth.status === 'checking' ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
            Recheck /api/health
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="api-test-case" className="text-xs font-medium text-[var(--hs-text-muted)]">
            Request case:
          </label>
          <select
            id="api-test-case"
            value={testCase}
            onChange={(e) => setTestCase(e.target.value as ApiTestCase)}
            className="hs-input px-2.5 py-1.5 text-xs"
          >
            <option value="sre">Valid SRE Incident Logs (200 OK)</option>
            <option value="empty">Empty input validation (400 Bad Request)</option>
            <option value="oversized">500,050-byte limit check (413 Payload Too Large)</option>
          </select>

          {apiStatus !== null && (
            <Badge tone={apiStatus === 200 ? 'accent' : 'amber'}>HTTP {apiStatus}</Badge>
          )}

          <button
            type="button"
            onClick={handleTestLiveApi}
            disabled={apiTesting}
            className="hs-btn-primary ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-60"
          >
            {apiTesting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" aria-hidden="true" /> Calling API…
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" /> Send Test Request
              </>
            )}
          </button>
        </div>

        {apiError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[color-mix(in_srgb,var(--hs-amber)_35%,transparent)] bg-[var(--hs-amber-soft)] px-3 py-2 text-xs text-[var(--hs-amber)]"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{apiError}</span>
          </div>
        )}

        {apiResponse && (
          <div className="relative">
            <div className="absolute right-3 top-3">
              <CopyButton value={apiResponse} label="Copy JSON" />
            </div>
            <pre className="hs-scroller max-h-72 overflow-auto rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-4 pr-24 font-mono text-[11px] leading-relaxed text-[var(--hs-text)]">
              {apiResponse}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
