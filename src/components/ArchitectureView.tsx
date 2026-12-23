import { useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Database,
  GitBranch,
  Loader2,
  Play,
  Send,
  Shield,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { PRESET_SCENARIOS } from '../engine';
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
    invariant: 'FATAL/ERROR/stack traces, HTTP 5xx, z-score/IQR outliers, signatures, and +/- diff edits survive verbatim.',
  },
  {
    id: 'vault',
    title: '5. Vault (CCR)',
    module: 'src/engine/hash.ts',
    complexity: 'O(n)',
    summary:
      'Indexes the unmodified raw payload under a content-addressed hs_... reference ID with dual 32-bit FNV-1a/avalanche checksum verification.',
    invariant: 'Zero permanent loss: models invoke headspace_retrieve(refId) whenever full raw context is needed.',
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

export function ArchitectureView() {
  const [selectedStage, setSelectedStage] = useState(PIPELINE_STAGES[3].id);
  const [apiTesting, setApiTesting] = useState(false);
  const [apiResponse, setApiResponse] = useState<string>('');
  const [apiStatus, setApiStatus] = useState<number | null>(null);

  const stage = PIPELINE_STAGES.find((s) => s.id === selectedStage) ?? PIPELINE_STAGES[0];

  const handleTestLiveApi = async () => {
    setApiTesting(true);
    setApiResponse('');
    setApiStatus(null);
    try {
      const sample = PRESET_SCENARIOS[0];
      const res = await fetch('/api/compress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: sample.payload,
          mode: 'balanced',
          modelId: 'gpt-4o',
          outputShaper: true,
        }),
      });
      setApiStatus(res.status);
      const text = await res.text();
      try {
        setApiResponse(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setApiResponse(
          'Local Vite dev server does not run /api/*. Deploy to Vercel or run `vercel dev` to hit the live serverless function.\n\nPreview response:\n' +
            text.slice(0, 260)
        );
      }
    } catch (err) {
      setApiResponse(`Request failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setApiTesting(false);
    }
  };

  return (
    <div className="hs-fade-in flex flex-col gap-5">
      <div>
        <Badge tone="cyan" className="mb-2">
          <Workflow className="h-3 w-3" /> System Design & Live Serverless API
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
          Architecture & Compression Pipeline
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
          One shared zero-dependency TypeScript core powers the browser studio, unit tests, and
          serverless API endpoint. Click any stage below to inspect its contract and invariants.
        </p>
      </div>

      {/* Interactive Flow Strip */}
      <div className="hs-card p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {PIPELINE_STAGES.map((st, idx) => (
            <div key={st.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedStage(st.id)}
                className={`rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition-colors ${
                  selectedStage === st.id
                    ? 'border-[var(--hs-accent)] bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                    : 'border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] text-[var(--hs-text-muted)] hover:text-[var(--hs-text)]'
                }`}
              >
                {st.title}
              </button>
              {idx < PIPELINE_STAGES.length - 1 && (
                <ArrowRight className="hidden h-3.5 w-3.5 text-[var(--hs-text-dim)] sm:block" />
              )}
            </div>
          ))}
        </div>

        <div className="hs-panel grid gap-4 p-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[var(--hs-text)]">{stage.title}</h2>
              <Badge tone="cyan">{stage.complexity}</Badge>
            </div>
            <p className="text-sm leading-relaxed text-[var(--hs-text-muted)]">{stage.summary}</p>
            <div className="mt-3 rounded-lg border border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)] px-3 py-2 text-xs text-[var(--hs-accent)]">
              <strong>Preservation Invariant:</strong> {stage.invariant}
            </div>
          </div>
          <div className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
                Source Module(s)
              </div>
              <code className="mt-1 block break-words text-xs text-[var(--hs-cyan)]">
                {stage.module}
              </code>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[var(--hs-text-muted)]">
              <Shield className="h-3.5 w-3.5 text-[var(--hs-accent)]" />
              100% deterministic & isomorphic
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
            icon: <Database className="h-4 w-4 text-[var(--hs-accent)]" />,
          },
          {
            name: 'LogSift',
            kind: 'Logs & JSONL Streams',
            desc: 'Normalizes repeating INFO/DEBUG templates with exact counts & time spans while keeping WARN/ERROR/FATAL lines and stack traces verbatim.',
            icon: <Cpu className="h-4 w-4 text-[var(--hs-rose)]" />,
          },
          {
            name: 'SyntaxFold',
            kind: 'TS / JS / Python / Go / Rust',
            desc: 'Preserves imports, exports, interfaces, type aliases, signatures, and throw/catch lines while folding verbose method bodies.',
            icon: <GitBranch className="h-4 w-4 text-[var(--hs-cyan)]" />,
          },
          {
            name: 'PatchTrim',
            kind: 'Unified Git Diffs',
            desc: 'Retains file headers, hunk ranges, and every +/- edit verbatim while collapsing long unchanged context runs.',
            icon: <Workflow className="h-4 w-4 text-[var(--hs-amber)]" />,
          },
          {
            name: 'ChunkDedup',
            kind: 'RAG & Search Results',
            desc: 'Hybrid word + bigram Jaccard similarity clustering collapses overlapping retrieved passages without losing unique facts.',
            icon: <Sparkles className="h-4 w-4 text-[var(--hs-accent)]" />,
          },
          {
            name: 'ProseDistill',
            kind: 'Long Natural Language',
            desc: 'Applies a strict word-count safety floor so short prompts stay byte-identical; trims filler phrases and duplicates on long text.',
            icon: <Shield className="h-4 w-4 text-[var(--hs-cyan)]" />,
          },
        ].map((eng) => (
          <div key={eng.name} className="hs-card-flat flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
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

      {/* Live Serverless Endpoint Tester */}
      <div className="hs-card flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--hs-text)]">
              <Send className="h-4 w-4 text-[var(--hs-accent)]" />
              Live Serverless Endpoint Tester
            </h2>
            <p className="text-xs text-[var(--hs-text-muted)]">
              Send a real <code className="font-mono">POST /api/compress</code> request using the
              SRE Incident Logs sample payload.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {apiStatus && (
              <Badge tone={apiStatus === 200 ? 'accent' : 'amber'}>HTTP {apiStatus}</Badge>
            )}
            <button
              type="button"
              onClick={handleTestLiveApi}
              disabled={apiTesting}
              className="hs-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-60"
            >
              {apiTesting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Calling API…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" /> Test POST /api/compress
                </>
              )}
            </button>
          </div>
        </div>
        {apiResponse && (
          <div className="relative">
            <div className="absolute right-3 top-3">
              <CopyButton value={apiResponse} label="Copy JSON" />
            </div>
            <pre className="hs-scroller max-h-72 overflow-auto rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-4 font-mono text-[11px] leading-relaxed text-[var(--hs-text)]">
              {apiResponse}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
