import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  Columns2,
  Database,
  Download,
  FileUp,
  Gauge,
  Layers,
  Maximize2,
  Rows2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import {
  formatUsd,
  getModelPricing,
  measureCompression,
  MODEL_CATALOG,
  PRESET_SCENARIOS,
  PRICING_SNAPSHOT_DATE,
  utf8ByteLength,
} from '../engine';
import type {
  CompressionMode,
  CompressionResult,
  ContentKind,
  PresetScenario,
  TimingStats,
} from '../engine';
import { Badge, CopyButton, StatCard } from './UiPrimitives';

interface StudioViewProps {
  input: string;
  onInputChange: (val: string) => void;
  systemPrompt: string;
  mode: CompressionMode;
  onModeChange: (m: CompressionMode) => void;
  modelId: string;
  onModelChange: (id: string) => void;
  forceKind: ContentKind | 'auto';
  onForceKindChange: (k: ContentKind | 'auto') => void;
  targetBudget: number;
  onTargetBudgetChange: (n: number) => void;
  outputShaper: boolean;
  onOutputShaperChange: (v: boolean) => void;
  verbosityLevel: 1 | 2 | 3;
  onVerbosityLevelChange: (v: 1 | 2 | 3) => void;
  activePresetId: string;
  onSelectPreset: (preset: PresetScenario) => void;
  result: CompressionResult;
  onSaveRun: () => void;
  onOpenVault: (refId: string) => void;
  onOpenCacheAligner: () => void;
  onToast: (msg: string) => void;
}

type OutputTab = 'output' | 'diff' | 'signals' | 'trace';
type SnippetTab = 'curl' | 'ts' | 'mcp';
type LayoutMode = 'split' | 'focus' | 'stacked';

const API_BYTE_LIMIT = 500_000;
const DIFF_LINE_CAP = 180;

export function StudioView({
  input,
  onInputChange,
  systemPrompt,
  mode,
  onModeChange,
  modelId,
  onModelChange,
  forceKind,
  onForceKindChange,
  targetBudget,
  onTargetBudgetChange,
  outputShaper,
  onOutputShaperChange,
  verbosityLevel,
  onVerbosityLevelChange,
  activePresetId,
  onSelectPreset,
  result,
  onSaveRun,
  onOpenVault,
  onOpenCacheAligner,
  onToast,
}: StudioViewProps) {
  const [outputTab, setOutputTab] = useState<OutputTab>('output');
  const [snippetTab, setSnippetTab] = useState<SnippetTab>('curl');
  const [layout, setLayout] = useState<LayoutMode>('split');
  // Collapsed by default on compact screens so editors start higher above the fold.
  const [showControls, setShowControls] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [warmTiming, setWarmTiming] = useState<{ key: string; stats: TimingStats } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const model = getModelPricing(modelId);
  const retainedPct = Math.max(0, Math.min(100, 100 - result.compressionPct));
  const isEmpty = !input.trim();
  const exceedsApiLimit = result.bytesBefore > API_BYTE_LIMIT;

  const timingKey = `${input.length}:${result.engine}:${mode}:${modelId}:${forceKind}:${targetBudget}`;
  const activeWarmStats = warmTiming && warmTiming.key === timingKey ? warmTiming.stats : null;

  const handleMeasureWarm = () => {
    if (isEmpty) return;
    const measured = measureCompression(
      input,
      {
        mode,
        modelId,
        forceKind,
        targetBudget: targetBudget > 0 ? targetBudget : undefined,
        outputShaper,
        verbosityLevel,
        systemPrompt,
        enableVault: true,
      },
      { warmupRuns: 2, iterations: 9 }
    );
    setWarmTiming({ key: timingKey, stats: measured.timing });
    onToast(
      `Warm median: ${measured.timing.medianMs.toFixed(2)} ms (p95 ${measured.timing.p95Ms.toFixed(2)} ms across 9 runs)`
    );
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    if (file.size > 2_000_000) {
      setUploadError(
        `File "${file.name}" is ${(file.size / 1_000_000).toFixed(2)} MB. Local studio limits uploads to 2 MB to keep browser editing responsive.`
      );
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      setUploadError(`Failed to read "${file.name}". Please ensure it is a UTF-8 text file.`);
    };
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const bytes = utf8ByteLength(reader.result);
        onInputChange(reader.result);
        if (bytes > API_BYTE_LIMIT) {
          onToast(`Loaded ${file.name} locally (${Math.round(bytes / 1000)} KB — exceeds 500 KB remote API cap)`);
        } else {
          onToast(`Loaded ${file.name} (${bytes.toLocaleString()} bytes)`);
        }
      }
    };
    reader.readAsText(file);
  };

  const handleDownload = () => {
    if (isEmpty) return;
    const blob = new Blob([result.compressed], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `headspace-compressed-${result.contentKind}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Downloaded compressed ${result.contentKind.toUpperCase()} output`);
  };

  const handleSave = () => {
    if (isEmpty) return;
    onSaveRun();
    setSavedToast(true);
    onToast(`Saved ${result.engine} run (−${result.compressionPct}% est.) locally to Saved History & Vault`);
    setTimeout(() => setSavedToast(false), 1600);
  };

  const allCompressedLines = useMemo(
    () => (isEmpty ? [] : result.compressed.split('\n')),
    [isEmpty, result.compressed]
  );

  const diffLines = useMemo(() => {
    if (isEmpty) return [];
    const origSet = new Set(result.original.split('\n').map((l) => l.trim()));
    return allCompressedLines.slice(0, DIFF_LINE_CAP).map((line, i) => {
      const t = line.trim();
      const isMeta =
        t.startsWith('# [') ||
        t.includes('__headspace') ||
        t.includes('folded') ||
        t.includes('omitted') ||
        t.startsWith('[×') ||
        t.includes('merged near-duplicates');
      const isCritical = /\b(FATAL|PANIC|ERROR|503|2840|exception)\b/i.test(t);
      const isVerbatim = t.length > 0 && origSet.has(t);
      return { line, num: i + 1, isMeta, isCritical, isVerbatim };
    });
  }, [isEmpty, result.original, allCompressedLines]);

  const diffTruncatedCount = Math.max(0, allCompressedLines.length - DIFF_LINE_CAP);

  const apiSnippet = useMemo(() => {
    const samplePreview = (input || 'INFO example log line').slice(0, 120);
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://headspace-ai.vercel.app';
    if (snippetTab === 'curl') {
      const jsonBody = JSON.stringify({
        input: samplePreview.length < input.length ? `${samplePreview}...` : samplePreview,
        mode,
        modelId,
        outputShaper,
      });
      const shellSafe = jsonBody.replace(/'/g, `'\\''`);
      return `curl -X POST ${origin}/api/compress \\\n  -H "Content-Type: application/json" \\\n  -d '${shellSafe}'`;
    }
    if (snippetTab === 'ts') {
      return `import { compress } from './src/engine';

const result = compress(toolPayload, {
  mode: '${mode}',
  modelId: '${modelId}',
  ${targetBudget > 0 ? `targetBudget: ${targetBudget},\n  ` : ''}outputShaper: ${outputShaper},
  verbosityLevel: ${verbosityLevel},
});

console.log(\`Saved \${result.tokensSaved} tokens (\${result.compressionPct}%)\`);
console.log('Vault Ref:', result.vaultRef?.refId);`;
    }
    return JSON.stringify(
      {
        tool: 'headspace_compress',
        arguments: { mode, modelId, enableVault: true, outputShaper },
        responseMeta: {
          refId: result.vaultRef?.refId ?? null,
          engine: result.engine,
          tokensBefore: result.tokensBefore,
          tokensAfter: result.tokensAfter,
          compressionPct: result.compressionPct,
        },
      },
      null,
      2
    );
  }, [input, mode, modelId, targetBudget, outputShaper, verbosityLevel, snippetTab, result]);

  const signalTone = (kind: string): 'rose' | 'amber' | 'cyan' | 'accent' | 'neutral' => {
    if (kind === 'fatal' || kind === 'error') return 'rose';
    if (kind === 'warning' || kind === 'outlier') return 'amber';
    if (kind === 'signature' || kind === 'hunk') return 'cyan';
    return 'accent';
  };

  return (
    <div className="hs-fade-in flex flex-col gap-3 min-w-0">
      {/* Beginner-Friendly Hero + 3-Step Guide */}
      <div className="hs-card-flat flex flex-col gap-3 p-3.5 sm:p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-[var(--hs-text)] sm:text-xl">
                Shorten text before sending it to an AI model
              </h1>
              <Badge tone="accent">
                <Sparkles className="h-3 w-3" aria-hidden="true" /> Runs in your browser
              </Badge>
              {result.cacheReport.issues.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenCacheAligner}
                  className="rounded-full transition-opacity hover:opacity-85 focus-visible:outline-2"
                  title="The example system instructions contain changing dates/IDs that can stop AI providers from reusing cached text. Click to check in Cache Check."
                >
                  <Badge tone="amber">
                    {result.cacheReport.issues.length} cache alert
                    {result.cacheReport.issues.length === 1 ? '' : 's'} →
                  </Badge>
                </button>
              )}
            </div>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[var(--hs-text-muted)]">
              Headspace helps you shorten text sent to AI models, compare the before/after, and
              estimate token/cost savings.{' '}
              <strong className="text-[var(--hs-text)]">Tokens</strong> are small chunks of text AI
              models count and bill for (roughly 3–4 letters).{' '}
              <strong className="text-[var(--hs-text)]">Context</strong> is all the text you send in
              one request.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="hidden sm:inline-flex items-center rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface)] p-0.5"
              role="group"
              aria-label="Workbench layout"
            >
              {(
                [
                  { id: 'split', icon: Columns2, title: 'Side-by-side view' },
                  { id: 'stacked', icon: Rows2, title: 'Top-to-bottom view' },
                  { id: 'focus', icon: Maximize2, title: 'Full-width result view' },
                ] as Array<{ id: LayoutMode; icon: typeof Columns2; title: string }>
              ).map(({ id, icon: Icon, title }) => (
                <button
                  key={id}
                  type="button"
                  title={title}
                  aria-label={title}
                  aria-pressed={layout === id}
                  onClick={() => setLayout(id)}
                  className={`rounded-md p-1.5 transition-colors ${
                    layout === id
                      ? 'bg-[var(--hs-surface-hover)] text-[var(--hs-accent)]'
                      : 'text-[var(--hs-text-dim)] hover:text-[var(--hs-text)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={isEmpty}
              title="Saves this comparison and its original full text locally in your browser (Saved History & Vault)."
              className="hs-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {savedToast ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Saved locally
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" /> Save Run
                </>
              )}
            </button>
          </div>
        </div>

        {/* Simple 3-Step Guide */}
        <ol className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-[11.5px]">
          <li className="flex items-center gap-2 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-1.5">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--hs-accent-soft)] font-mono text-[10px] font-bold text-[var(--hs-accent)]">
              1
            </span>
            <span className="text-[var(--hs-text-muted)]">
              <strong className="text-[var(--hs-text)]">Paste or choose example</strong> — logs, JSON, code, or diffs
            </span>
          </li>
          <li className="flex items-center gap-2 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-1.5">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--hs-accent-soft)] font-mono text-[10px] font-bold text-[var(--hs-accent)]">
              2
            </span>
            <span className="text-[var(--hs-text-muted)]">
              <strong className="text-[var(--hs-text)]">Compress automatically</strong> — happens right in this browser
            </span>
          </li>
          <li className="flex items-center gap-2 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-1.5">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--hs-accent-soft)] font-mono text-[10px] font-bold text-[var(--hs-accent)]">
              3
            </span>
            <span className="text-[var(--hs-text-muted)]">
              <strong className="text-[var(--hs-text)]">Compare before &amp; after</strong> — review kept lines &amp; estimates
            </span>
          </li>
        </ol>

        {/* Honest Plain-Language Disclosure Strip */}
        <p className="text-[11px] leading-relaxed text-[var(--hs-text-dim)]">
          <strong className="text-[var(--hs-text-muted)]">Good to know:</strong> Token and cost numbers are{' '}
          <strong className="text-[var(--hs-text-muted)]">estimates</strong>. Headspace{' '}
          <strong className="text-[var(--hs-text-muted)]">does not call an AI model</strong> (no API key needed). Rule-based compression{' '}
          <strong className="text-[var(--hs-text-muted)]">cannot guarantee full meaning preservation</strong> — always inspect important results; originals can be kept in your local <strong className="text-[var(--hs-text-muted)]">Vault</strong>. Only the header status check and optional API Tester contact the server.
        </p>
      </div>

      {/* Presets + Controls Toggle Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
          Examples
        </span>
        {PRESET_SCENARIOS.map((preset) => {
          const active = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              title={preset.description}
              onClick={() => {
                setUploadError(null);
                onSelectPreset(preset);
                onToast(`Loaded ${preset.title}`);
              }}
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                active
                  ? 'border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                  : 'border-[var(--hs-border)] bg-[var(--hs-surface)] text-[var(--hs-text-muted)] hover:border-[var(--hs-border-strong)] hover:text-[var(--hs-text)]'
              }`}
            >
              {preset.shortLabel}
            </button>
          );
        })}

        <input
          ref={fileRef}
          type="file"
          accept=".txt,.log,.json,.ts,.tsx,.js,.py,.md,.diff,.patch,.csv"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files?.[0])}
        />
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="hs-btn-ghost inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium"
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" /> Open file
          </button>
          <button
            type="button"
            aria-expanded={showControls}
            aria-controls="studio-tuning-panel"
            onClick={() => setShowControls((v) => !v)}
            className={`hs-btn-ghost inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap ${
              showControls ? 'border-[var(--hs-accent-border)] text-[var(--hs-accent)]' : ''
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline capitalize">Options · {mode} · {model.label}</span>
            <span className="sm:hidden">Options</span>
          </button>
        </div>
      </div>

      {/* Upload / API Limit Warnings */}
      {uploadError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--hs-rose)_35%,transparent)] bg-[var(--hs-rose-soft)] px-3.5 py-2 text-xs text-[var(--hs-rose)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-[11px] font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {exceedsApiLimit && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--hs-amber)_35%,transparent)] bg-[var(--hs-amber-soft)] px-3.5 py-2 text-xs text-[var(--hs-amber)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Payload is {result.bytesBefore.toLocaleString()} UTF-8 bytes — works locally in your browser, but exceeds the 500,000-byte remote <code className="font-mono">/api/compress</code> limit (HTTP 413).
          </span>
        </div>
      )}

      {/* Expandable Tuning Drawer (collapsed by default to prioritize editors) */}
      {showControls && (
        <div
          id="studio-tuning-panel"
          className="hs-card-flat grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[1.25fr_1.2fr_1.1fr_0.85fr_1.2fr]"
        >
          <div className="flex flex-col gap-1 min-w-0">
            <span
              id="studio-mode-label"
              className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]"
            >
              Compression Mode
            </span>
            <div
              role="group"
              aria-labelledby="studio-mode-label"
              className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-0.5"
            >
              {(['safe', 'balanced', 'aggressive'] as CompressionMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  onClick={() => onModeChange(m)}
                  className={`rounded-md px-1.5 py-1 text-[11px] font-medium capitalize whitespace-nowrap transition-colors ${
                    mode === m
                      ? 'bg-[var(--hs-accent)] text-[var(--hs-accent-ink)]'
                      : 'text-[var(--hs-text-muted)] hover:text-[var(--hs-text)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <label
              htmlFor="studio-model-select"
              className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]"
            >
              Pricing &amp; Token Profile
            </label>
            <select
              id="studio-model-select"
              value={modelId}
              onChange={(e) => onModelChange(e.target.value)}
              className="hs-input w-full px-2.5 py-1.5 text-xs"
            >
              {MODEL_CATALOG.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.provider} · {m.label} (${m.inputPerMillion}/M est.)
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <label
              htmlFor="studio-router-select"
              className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]"
            >
              Content Router
            </label>
            <select
              id="studio-router-select"
              value={forceKind}
              onChange={(e) => onForceKindChange(e.target.value as ContentKind | 'auto')}
              className="hs-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="auto">Auto ({result.contentKind.toUpperCase()})</option>
              <option value="logs">Logs (LogSift)</option>
              <option value="json">JSON (ArrayForge)</option>
              <option value="code">Code (SyntaxFold)</option>
              <option value="diff">Git Diff (PatchTrim)</option>
              <option value="rag">RAG Chunks (ChunkDedup)</option>
              <option value="mixed">Mixed (MixedRouter)</option>
              <option value="prose">Prose (ProseDistill)</option>
            </select>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center justify-between text-[10.5px]">
              <label
                htmlFor="studio-budget-range"
                className="font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]"
              >
                Budget Ceiling
              </label>
              <span className="font-mono text-[var(--hs-text-muted)]">
                {targetBudget === 0 ? 'Auto' : `${targetBudget} tok`}
              </span>
            </div>
            <input
              id="studio-budget-range"
              type="range"
              min={0}
              max={1500}
              step={50}
              value={targetBudget}
              onChange={(e) => onTargetBudgetChange(Number(e.target.value))}
              className="accent-emerald mt-1.5 w-full"
            />
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center justify-between">
              <label
                htmlFor="output-shaper-toggle"
                className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]"
              >
                Output Shaper
              </label>
              <input
                id="output-shaper-toggle"
                type="checkbox"
                checked={outputShaper}
                onChange={(e) => onOutputShaperChange(e.target.checked)}
                className="accent-emerald h-3.5 w-3.5"
              />
            </div>
            <div
              role="group"
              aria-label="Output shaper verbosity level"
              className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-0.5"
            >
              {([1, 2, 3] as Array<1 | 2 | 3>).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  disabled={!outputShaper}
                  aria-pressed={verbosityLevel === lvl && outputShaper}
                  onClick={() => onVerbosityLevelChange(lvl)}
                  className={`rounded-md px-1.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    verbosityLevel === lvl && outputShaper
                      ? 'bg-[var(--hs-cyan-soft)] text-[var(--hs-cyan)] border border-[color-mix(in_srgb,var(--hs-cyan)_35%,transparent)]'
                      : 'text-[var(--hs-text-muted)]'
                  }`}
                >
                  L{lvl} {lvl === 1 ? 'Soft' : lvl === 2 ? 'Mid' : 'Max'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Core Summary Bar: Before / After / Saved prominently paired with Footprint + Timing */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard
          compact
          label="Before (est.)"
          value={`${result.tokensBefore.toLocaleString()} tok`}
          sub={`${result.bytesBefore.toLocaleString()} UTF-8 bytes`}
        />
        <StatCard
          compact
          label="After (est.)"
          value={`${result.tokensAfter.toLocaleString()} tok`}
          sub={`${retainedPct.toFixed(0)}% of input tokens`}
          tone="cyan"
        />
        <StatCard
          compact
          label="Estimated Saved"
          value={`${result.compressionPct}%`}
          sub={`−${result.tokensSaved.toLocaleString()} tok`}
          tone={result.compressionPct > 0 ? 'accent' : 'neutral'}
          icon={<Zap className="h-3.5 w-3.5 text-[var(--hs-accent)]" />}
        />
        <StatCard
          compact
          label={activeWarmStats ? 'Warm Median' : '1-Run Time'}
          value={
            activeWarmStats
              ? `${activeWarmStats.medianMs.toFixed(2)} ms`
              : `${result.latencyMs.toFixed(2)} ms`
          }
          sub={
            activeWarmStats
              ? `${result.engine} · p95 ${activeWarmStats.p95Ms.toFixed(2)} ms`
              : `${result.engine} · browser`
          }
          icon={<Activity className="h-3.5 w-3.5 text-[var(--hs-cyan)]" />}
        />
        <div className="col-span-2 sm:col-span-1 min-w-0">
          <StatCard
            compact
            label="Est. Saved / 1K Calls"
            value={formatUsd(result.estimatedSavedPer1kUsd)}
            sub={`Illustrative (${PRICING_SNAPSHOT_DATE}) · ${model.label}`}
            tone={result.estimatedSavedPer1kUsd > 0 ? 'accent' : 'neutral'}
          />
        </div>
      </div>

      {/* Inline Footprint Meter + Warm Timing Control */}
      <div className="hs-card-flat flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap">
          <span className="text-[var(--hs-text-muted)]">Tokens</span>
          <ArrowRight className="h-3 w-3 text-[var(--hs-text-dim)]" aria-hidden="true" />
          <span className="font-mono text-[var(--hs-accent)] tabular-nums">
            {result.tokensBefore.toLocaleString()} → {result.tokensAfter.toLocaleString()}
          </span>
        </div>
        <div
          className="flex h-2 flex-1 min-w-[120px] overflow-hidden rounded-full border border-[var(--hs-border)] bg-[var(--hs-code-bg)]"
          role="img"
          aria-label={`${retainedPct.toFixed(0)}% tokens retained, ${result.compressionPct}% estimated saved`}
        >
          <div
            className="h-full bg-[var(--hs-cyan)] motion-safe:transition-all motion-safe:duration-300"
            style={{ width: `${isEmpty ? 0 : retainedPct}%` }}
          />
          <div
            className="h-full bg-[var(--hs-accent)] motion-safe:transition-all motion-safe:duration-300"
            style={{ width: `${isEmpty ? 0 : result.compressionPct}%` }}
          />
        </div>
        <button
          type="button"
          disabled={isEmpty}
          onClick={handleMeasureWarm}
          title="Runs 2 discarded warm-up passes plus 9 timed passes via performance.now() and shows the median. Studio's default figure is a single render pass that can include JIT/GC spikes."
          className="hs-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Gauge className="h-3 w-3" aria-hidden="true" />
          {activeWarmStats ? 'Re-measure median' : 'Measure warm median'}
        </button>
      </div>

      {/* Main Workbench */}
      <div
        className={`grid gap-3.5 min-w-0 ${
          layout === 'split' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {layout !== 'focus' && (
          <section className="hs-card flex min-w-0 flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hs-border)] px-3.5 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <Layers className="h-4 w-4 shrink-0 text-[var(--hs-text-muted)]" aria-hidden="true" />
                <label
                  htmlFor="studio-raw-input"
                  className="text-xs font-semibold uppercase tracking-wide text-[var(--hs-text)]"
                >
                  Raw Input
                </label>
                <Badge tone="neutral">{isEmpty ? 0 : input.split('\n').length} lines</Badge>
              </div>
              <div className="flex items-center gap-1.5">
                <CopyButton
                  value={input}
                  label="Copy"
                  onCopied={() => onToast('Copied raw payload to clipboard')}
                />
                <button
                  type="button"
                  disabled={!input}
                  onClick={() => {
                    onInputChange('');
                    setUploadError(null);
                  }}
                  className="hs-btn-ghost px-2.5 py-1 text-xs disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Clear
                </button>
              </div>
            </div>
            <div
              className="flex-1 p-2.5"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileUpload(e.dataTransfer.files?.[0]);
              }}
            >
              <textarea
                id="studio-raw-input"
                value={input}
                onChange={(e) => onInputChange(e.target.value)}
                spellCheck={false}
                placeholder="Paste raw JSON arrays, server logs, source code, git diffs, RAG chunks, or drop a UTF-8 file here..."
                className={`hs-input hs-scroller w-full resize-y p-3 font-mono text-[12px] leading-relaxed ${
                  layout === 'stacked'
                    ? 'min-h-[220px] h-[280px]'
                    : 'min-h-[280px] h-[50vh] max-h-[560px]'
                }`}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3.5 py-2 text-[11px] text-[var(--hs-text-muted)]">
              <span className="truncate">
                {isEmpty ? 'Waiting for input' : result.detectionReason}
              </span>
              <span className="font-mono tabular-nums shrink-0">
                {result.tokensBefore.toLocaleString()} tok (est.)
              </span>
            </div>
          </section>
        )}

        <section className="hs-card flex min-w-0 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hs-border)] px-3 py-2">
            <div
              className="flex flex-wrap items-center gap-1"
              role="tablist"
              aria-label="Compression output views"
            >
              {(
                [
                  { id: 'output', label: 'Compressed' },
                  { id: 'diff', label: 'Diff View' },
                  { id: 'signals', label: `Signals (${result.preservedSignals.length})` },
                  { id: 'trace', label: 'Trace' },
                ] as Array<{ id: OutputTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={outputTab === tab.id}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setOutputTab(tab.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    outputTab === tab.id
                      ? 'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)] border border-[var(--hs-accent-border)]'
                      : 'border border-transparent text-[var(--hs-text-muted)] hover:bg-[var(--hs-surface-hover)] hover:text-[var(--hs-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {layout === 'focus' && (
                <button
                  type="button"
                  onClick={() => setLayout('split')}
                  className="hs-btn-ghost px-2 py-1 text-xs whitespace-nowrap"
                >
                  Show input
                </button>
              )}
              <CopyButton
                value={result.compressed}
                label="Copy"
                disabled={isEmpty}
                onCopied={() => onToast(`Copied compressed output (−${result.compressionPct}%)`)}
              />
              <button
                type="button"
                disabled={isEmpty}
                onClick={handleDownload}
                className="hs-btn-ghost inline-flex items-center gap-1 px-2 py-1 text-xs disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Download compressed payload"
                title="Download compressed payload"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            id={`panel-${outputTab}`}
            role="tabpanel"
            aria-labelledby={`tab-${outputTab}`}
            className={`hs-scroller overflow-auto p-3 ${
              layout === 'focus'
                ? 'min-h-[340px] h-[60vh] max-h-[680px]'
                : layout === 'stacked'
                  ? 'min-h-[240px] h-[340px]'
                  : 'min-h-[280px] h-[calc(50vh+20px)] max-h-[580px]'
            }`}
          >
            {isEmpty ? (
              <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-center text-xs text-[var(--hs-text-muted)]">
                <Layers className="h-8 w-8 opacity-40" aria-hidden="true" />
                <p className="font-medium text-[var(--hs-text)]">No payload to compress</p>
                <p className="max-w-xs">
                  Paste text into Raw Input, open a file, or choose an example above to shorten it right in your browser.
                </p>
              </div>
            ) : (
              <>
                {outputTab === 'output' && (
                  <div className="flex flex-col gap-2.5">
                    {result.skippedReason && (
                      <div className="rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-2 text-xs text-[var(--hs-text-muted)]">
                        <strong className="text-[var(--hs-text)]">Unmodified (safe):</strong>{' '}
                        {result.skippedReason}
                      </div>
                    )}
                    <pre className="rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-3 font-mono text-[12px] leading-relaxed text-[var(--hs-text)] whitespace-pre-wrap break-words">
                      {result.compressed}
                    </pre>
                    {result.outputShaper.enabled && (
                      <div className="rounded-lg border border-[color-mix(in_srgb,var(--hs-cyan)_30%,transparent)] bg-[var(--hs-cyan-soft)] p-3 text-xs">
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 font-semibold text-[var(--hs-cyan)]">
                          <span>Output Shaper Tail (L{result.outputShaper.level} · Cache-Safe)</span>
                          <span className="font-mono text-[11px]">
                            est. −{result.outputShaper.estimatedReductionPct[0]}% to{' '}
                            {result.outputShaper.estimatedReductionPct[1]}% output
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-[var(--hs-text)]">
                          {result.outputShaper.appendedInstruction}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {outputTab === 'diff' && (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-1.5 text-[10.5px] text-[var(--hs-text-muted)]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-1 rounded-full bg-[var(--hs-rose)]" aria-hidden="true" /> Critical / Error (verbatim)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-1 rounded-full bg-[var(--hs-accent)]" aria-hidden="true" /> Folded Summary Template
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-1 rounded-full bg-[var(--hs-text-dim)]" aria-hidden="true" /> Kept Context
                      </span>
                    </div>
                    <div className="overflow-hidden rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] font-mono text-[11.5px] leading-relaxed">
                      {diffLines.map((row) => (
                        <div
                          key={row.num}
                          className={`flex gap-3 px-2.5 py-0.5 whitespace-pre-wrap break-words ${
                            row.isCritical
                              ? 'border-l-2 border-[var(--hs-rose)] bg-[var(--hs-rose-soft)] text-[var(--hs-text)]'
                              : row.isMeta
                                ? 'border-l-2 border-[var(--hs-accent)] bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                                : 'border-l-2 border-transparent text-[var(--hs-text)]'
                          }`}
                        >
                          <span className="w-7 shrink-0 select-none text-right text-[var(--hs-text-dim)] opacity-80 tabular-nums">
                            {row.num}
                          </span>
                          <span className="min-w-0 flex-1">{row.line || ' '}</span>
                        </div>
                      ))}
                    </div>
                    {diffTruncatedCount > 0 && (
                      <p className="text-[11px] text-[var(--hs-text-muted)]">
                        Showing first {DIFF_LINE_CAP} of {allCompressedLines.length} lines. Switch to Compressed view or download to inspect the full output.
                      </p>
                    )}
                  </div>
                )}

                {outputTab === 'signals' && (
                  <div className="flex flex-col gap-2">
                    {result.preservedSignals.length === 0 ? (
                      <div className="flex h-48 flex-col items-center justify-center gap-2 text-center text-xs text-[var(--hs-text-muted)]">
                        <ShieldCheck className="h-8 w-8 opacity-40" aria-hidden="true" />
                        <p>No folded signals required annotation for this payload.</p>
                      </div>
                    ) : (
                      result.preservedSignals.map((sig, idx) => (
                        <div key={`${sig.label}-${idx}`} className="hs-panel flex flex-col gap-1.5 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <Badge tone={signalTone(sig.kind)}>{sig.kind.toUpperCase()}</Badge>
                            <span className="text-[11px] font-medium text-[var(--hs-text-muted)]">
                              {sig.label}
                            </span>
                          </div>
                          <code className="block truncate rounded bg-[var(--hs-code-bg)] px-2 py-1 text-[11px] text-[var(--hs-text)]">
                            {sig.excerpt}
                          </code>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {outputTab === 'trace' && (
                  <div className="flex flex-col gap-2">
                    <p className="text-[11px] text-[var(--hs-text-muted)]">
                      Per-stage single-run browser timings (subject to JS JIT warm-up &amp; GC). Use “Measure warm median” above for repeatable numbers.
                    </p>
                    {result.stages.map((st, idx) => (
                      <div key={st.stage} className="hs-panel flex flex-col gap-1.5 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--hs-surface-hover)] font-mono text-[10px] font-bold text-[var(--hs-text)]">
                              {idx + 1}
                            </span>
                            <span className="text-xs font-semibold text-[var(--hs-text)]">{st.stage}</span>
                            <Badge tone="neutral">{st.engine}</Badge>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            <span className="text-[var(--hs-text-dim)]">{st.durationMs.toFixed(2)} ms</span>
                            <Badge
                              tone={
                                st.status === 'warning'
                                  ? 'amber'
                                  : st.status === 'skipped'
                                    ? 'neutral'
                                    : 'accent'
                              }
                            >
                              {st.deltaTokens < 0
                                ? `${st.deltaTokens} tok`
                                : st.deltaTokens > 0
                                  ? `+${st.deltaTokens} tok`
                                  : st.status}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-xs text-[var(--hs-text-muted)]">{st.detail}</p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3.5 py-2 text-[11px] text-[var(--hs-text-muted)]">
            <div className="flex items-center gap-2 min-w-0">
              {result.vaultRef && !isEmpty ? (
                <button
                  type="button"
                  onClick={() => onOpenVault(result.vaultRef!.refId)}
                  className="inline-flex items-center gap-1 font-mono text-[var(--hs-cyan)] hover:underline truncate"
                >
                  <Database className="h-3 w-3 shrink-0" aria-hidden="true" /> Local Vault: {result.vaultRef.refId}
                </button>
              ) : (
                <span>Local Vault: unmodified</span>
              )}
            </div>
            <span className="font-mono tabular-nums shrink-0">
              {result.tokensAfter.toLocaleString()} tok · {activeWarmStats ? `${activeWarmStats.medianMs.toFixed(2)} ms median` : `${result.latencyMs.toFixed(2)} ms`}
            </span>
          </div>
        </section>
      </div>

      {/* Integration Snippet Bar */}
      <div className="hs-card-flat overflow-hidden min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hs-border)] px-4 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <Terminal className="h-4 w-4 text-[var(--hs-accent)]" aria-hidden="true" />
            <span className="text-xs font-semibold text-[var(--hs-text)]">
              Optional Developer Snippet (API / Code / MCP)
            </span>
            <div className="flex items-center gap-1" role="group" aria-label="Snippet language">
              {(['curl', 'ts', 'mcp'] as SnippetTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={snippetTab === t}
                  onClick={() => setSnippetTab(t)}
                  className={`rounded px-2 py-0.5 font-mono text-[11px] uppercase transition-colors ${
                    snippetTab === t
                      ? 'bg-[var(--hs-cyan-soft)] text-[var(--hs-cyan)]'
                      : 'text-[var(--hs-text-dim)] hover:text-[var(--hs-text)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <CopyButton
            value={apiSnippet}
            label="Copy snippet"
            onCopied={() => onToast(`Copied ${snippetTab.toUpperCase()} snippet`)}
          />
        </div>
        <pre className="hs-scroller overflow-x-auto bg-[var(--hs-code-bg)] p-3.5 font-mono text-[11.5px] leading-relaxed text-[var(--hs-text)]">
          {apiSnippet}
        </pre>
      </div>
    </div>
  );
}
