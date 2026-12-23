import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  Database,
  Download,
  FileUp,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import {
  formatUsd,
  getModelPricing,
  MODEL_CATALOG,
  PRESET_SCENARIOS,
} from '../engine';
import type {
  CompressionMode,
  CompressionResult,
  ContentKind,
  PresetScenario,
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
}

type OutputTab = 'output' | 'signals' | 'diff' | 'trace';
type SnippetTab = 'curl' | 'ts' | 'mcp';

export function StudioView({
  input,
  onInputChange,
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
}: StudioViewProps) {
  const [outputTab, setOutputTab] = useState<OutputTab>('output');
  const [snippetTab, setSnippetTab] = useState<SnippetTab>('curl');
  const [showControls, setShowControls] = useState(true);
  const [savedToast, setSavedToast] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const model = getModelPricing(modelId);
  const retainedPct = Math.max(0, Math.min(100, 100 - result.compressionPct));

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onInputChange(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleDownload = () => {
    const blob = new Blob([result.compressed], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `headspace-compressed-${result.contentKind}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = () => {
    onSaveRun();
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  const diffLines = useMemo(() => {
    const origSet = new Set(result.original.split('\n').map((l) => l.trim()));
    const compLines = result.compressed.split('\n');
    return compLines.slice(0, 160).map((line, i) => {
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
      return { line, i, isMeta, isCritical, isVerbatim };
    });
  }, [result.original, result.compressed]);

  const apiSnippet = useMemo(() => {
    const samplePreview = input.slice(0, 140).replace(/\n/g, '\\n').replace(/"/g, '\\"');
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://headspace-ai.vercel.app';
    if (snippetTab === 'curl') {
      return `curl -X POST ${origin}/api/compress \\
  -H "Content-Type: application/json" \\
  -d '{"input":"${samplePreview}...","mode":"${mode}","modelId":"${modelId}","outputShaper":${outputShaper}}'`;
    }
    if (snippetTab === 'ts') {
      return `import { compress } from './src/engine';

const result = compress(toolPayload, {
  mode: '${mode}',
  modelId: '${modelId}',
  ${targetBudget > 0 ? `targetBudget: ${targetBudget},` : ''}
  outputShaper: ${outputShaper},
  verbosityLevel: ${verbosityLevel},
});

console.log(\`Saved \${result.tokensSaved} tokens (\${result.compressionPct}%)\`);
console.log('Vault Ref:', result.vaultRef?.refId);`;
    }
    return JSON.stringify(
      {
        tool: 'headspace_compress',
        arguments: {
          mode,
          modelId,
          enableVault: true,
          outputShaper,
        },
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
    if (kind === 'fatal') return 'rose';
    if (kind === 'error') return 'rose';
    if (kind === 'warning' || kind === 'outlier') return 'amber';
    if (kind === 'signature' || kind === 'hunk') return 'cyan';
    return 'accent';
  };

  return (
    <div className="hs-fade-in flex flex-col gap-5">
      {/* Compact Hero Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge tone="accent">
              <Sparkles className="h-3 w-3" /> In-Browser Engine · Zero Network
            </Badge>
            <Badge tone="cyan">Reversible CCR Vault</Badge>
            {result.cacheReport.issues.length > 0 && (
              <Badge tone="amber">
                Cache Warning: {result.cacheReport.issues.length} volatile marker
              </Badge>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)] sm:text-3xl">
            Context Compression Studio
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
            Trim bloated tool outputs, JSON arrays, server logs, code, diffs, and RAG chunks before
            they reach the LLM — keeping critical signals byte-for-byte intact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowControls((v) => !v)}
            className="hs-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {showControls ? 'Hide Controls' : 'Tune Engine'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="hs-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            {savedToast ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Logged to Analytics
              </>
            ) : (
              <>
                <BookmarkPlus className="h-3.5 w-3.5" /> Log Run to Analytics
              </>
            )}
          </button>
        </div>
      </div>

      {/* Scenario Selector Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
          Presets
        </span>
        {PRESET_SCENARIOS.map((preset) => {
          const active = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                  : 'border-[var(--hs-border)] bg-[var(--hs-surface)] text-[var(--hs-text-muted)] hover:border-[var(--hs-border-strong)] hover:text-[var(--hs-text)]'
              }`}
            >
              <span>{preset.shortLabel}</span>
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
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="hs-btn-ghost ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
        >
          <FileUp className="h-3.5 w-3.5" /> Upload File
        </button>
      </div>

      {/* Real-time Telemetry Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Tokens Before"
          value={result.tokensBefore.toLocaleString()}
          sub={`${result.bytesBefore.toLocaleString()} UTF-8 bytes`}
        />
        <StatCard
          label="Tokens After"
          value={result.tokensAfter.toLocaleString()}
          sub={`${result.bytesAfter.toLocaleString()} bytes (${retainedPct.toFixed(0)}% kept)`}
          tone="cyan"
        />
        <StatCard
          label="Tokens Saved"
          value={`${result.compressionPct}%`}
          sub={`−${result.tokensSaved.toLocaleString()} tokens eliminated`}
          tone={result.compressionPct > 0 ? 'accent' : 'neutral'}
          icon={<Zap className="h-3.5 w-3.5 text-[var(--hs-accent)]" />}
        />
        <StatCard
          label="Engine & Latency"
          value={result.engine}
          sub={`${result.latencyMs.toFixed(2)} ms · ${Math.round(result.detectionConfidence * 100)}% conf`}
          icon={<Activity className="h-3.5 w-3.5 text-[var(--hs-cyan)]" />}
        />
        <StatCard
          label={`Saved / 1K Calls`}
          value={formatUsd(result.estimatedSavedPer1kUsd)}
          sub={`${formatUsd(result.estimatedSavedPer1mUsd)} / 1M · ${model.label}`}
          tone={result.estimatedSavedPer1kUsd > 0 ? 'accent' : 'neutral'}
        />
      </div>

      {/* Token Compression Visual Ratio Bar */}
      <div className="hs-card-flat px-4 py-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-medium text-[var(--hs-text)]">
            <span>Context Footprint</span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--hs-text-dim)]" />
            <span className="font-mono text-[var(--hs-accent)]">
              {result.tokensBefore.toLocaleString()} → {result.tokensAfter.toLocaleString()} tokens
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[var(--hs-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--hs-cyan)]" /> Sent ({retainedPct.toFixed(1)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--hs-accent)]" /> Saved ({result.compressionPct}%)
            </span>
          </div>
        </div>
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--hs-code-bg)] border border-[var(--hs-border)]">
          <div
            className="h-full bg-[var(--hs-cyan)] transition-all duration-300"
            style={{ width: `${retainedPct}%` }}
          />
          <div
            className="h-full bg-[var(--hs-accent)] transition-all duration-300"
            style={{ width: `${result.compressionPct}%` }}
          />
        </div>
      </div>

      {/* Tunable Controls Bar */}
      {showControls && (
        <div className="hs-card-flat grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-[1.35fr_1.15fr_1.15fr_0.85fr_1.2fr]">
          {/* Mode */}
          <div className="flex flex-col gap-1.5 min-w-0">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
              Compression Mode
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-1">
              {(['safe', 'balanced', 'aggressive'] as CompressionMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onModeChange(m)}
                  className={`rounded-md px-1.5 py-1.5 text-[11px] font-medium capitalize whitespace-nowrap transition-colors ${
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

          {/* Model Pricing */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
              Target Model
            </label>
            <select
              value={modelId}
              onChange={(e) => onModelChange(e.target.value)}
              className="hs-input px-2.5 py-1.5 text-xs"
            >
              {MODEL_CATALOG.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.provider} · {m.label} (${m.inputPerMillion}/M)
                </option>
              ))}
            </select>
          </div>

          {/* Classifier Override */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
              Content Router
            </label>
            <select
              value={forceKind}
              onChange={(e) => onForceKindChange(e.target.value as ContentKind | 'auto')}
              className="hs-input px-2.5 py-1.5 text-xs"
            >
              <option value="auto">Auto-detect ({result.contentKind.toUpperCase()})</option>
              <option value="logs">Logs (LogSift)</option>
              <option value="json">JSON (ArrayForge)</option>
              <option value="code">Code (SyntaxFold)</option>
              <option value="diff">Git Diff (PatchTrim)</option>
              <option value="rag">RAG Chunks (ChunkDedup)</option>
              <option value="mixed">Mixed (MixedRouter)</option>
              <option value="prose">Prose (ProseDistill)</option>
            </select>
          </div>

          {/* Target Budget */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
                Token Budget
              </span>
              <span className="font-mono text-[var(--hs-text-muted)]">
                {targetBudget === 0 ? 'Off' : `${targetBudget} tok`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1500}
              step={50}
              value={targetBudget}
              onChange={(e) => onTargetBudgetChange(Number(e.target.value))}
              className="accent-emerald mt-1.5 w-full"
            />
          </div>

          {/* Output Shaper */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="output-shaper-toggle"
                className="text-[11px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]"
              >
                Output Shaper
              </label>
              <input
                id="output-shaper-toggle"
                type="checkbox"
                checked={outputShaper}
                onChange={(e) => onOutputShaperChange(e.target.checked)}
                className="accent-emerald h-4 w-4"
              />
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-1">
              {([1, 2, 3] as Array<1 | 2 | 3>).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  disabled={!outputShaper}
                  onClick={() => onVerbosityLevelChange(lvl)}
                  className={`rounded-md px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors disabled:opacity-40 ${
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

      {/* Main Side-by-Side Workbench */}
      <div className="grid gap-4 xl:grid-cols-2">
        {/* Input Pane */}
        <section className="hs-card flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hs-border)] px-4 py-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--hs-text-muted)]" />
              <h2 className="text-sm font-semibold text-[var(--hs-text)]">Raw Input Payload</h2>
              <Badge tone="neutral">{input.split('\n').length} lines</Badge>
            </div>
            <div className="flex items-center gap-2">
              <CopyButton value={input} label="Copy" />
              <button
                type="button"
                onClick={() => onInputChange('')}
                className="hs-btn-ghost px-2.5 py-1.5 text-xs"
              >
                Clear
              </button>
            </div>
          </div>
          <div
            className="flex-1 p-3"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileUpload(e.dataTransfer.files?.[0]);
            }}
          >
            <textarea
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              spellCheck={false}
              aria-label="Raw payload to compress"
              placeholder="Paste raw JSON arrays, server logs, source code, git diffs, RAG chunks, or drop a file here..."
              className="hs-input hs-scroller h-[420px] w-full resize-none p-3.5 font-mono text-[12px] leading-relaxed"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-4 py-2 text-[11px] text-[var(--hs-text-muted)]">
            <span>Classifier: {result.detectionReason}</span>
            <span className="font-mono tabular-nums">{result.tokensBefore.toLocaleString()} tok</span>
          </div>
        </section>

        {/* Output Pane */}
        <section className="hs-card flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hs-border)] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Output views">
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
                  type="button"
                  role="tab"
                  aria-selected={outputTab === tab.id}
                  onClick={() => setOutputTab(tab.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    outputTab === tab.id
                      ? 'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                      : 'text-[var(--hs-text-muted)] hover:bg-[var(--hs-surface-hover)] hover:text-[var(--hs-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <CopyButton value={result.compressed} label="Copy" />
              <button
                type="button"
                onClick={handleDownload}
                className="hs-btn-ghost inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
                title="Download compressed payload"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="hs-scroller h-[444px] overflow-auto p-3.5">
            {outputTab === 'output' && (
              <div className="flex flex-col gap-3">
                {result.skippedReason && (
                  <div className="rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-2 text-xs text-[var(--hs-text-muted)]">
                    <strong className="text-[var(--hs-text)]">Unmodified (safe):</strong>{' '}
                    {result.skippedReason}
                  </div>
                )}
                <pre className="rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-3.5 font-mono text-[12px] leading-relaxed text-[var(--hs-text)] whitespace-pre-wrap break-words">
                  {result.compressed}
                </pre>
                {result.outputShaper.enabled && (
                  <div className="rounded-lg border border-[color-mix(in_srgb,var(--hs-cyan)_30%,transparent)] bg-[var(--hs-cyan-soft)] p-3 text-xs">
                    <div className="mb-1 flex items-center justify-between font-semibold text-[var(--hs-cyan)]">
                      <span>Output Shaper Tail Directive (L{result.outputShaper.level} · Cache-Safe)</span>
                      <span className="font-mono">
                        est. −{result.outputShaper.estimatedReductionPct[0]}% to{' '}
                        {result.outputShaper.estimatedReductionPct[1]}% output tokens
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
              <div className="flex flex-col gap-1 font-mono text-[11.5px] leading-relaxed">
                {diffLines.map((row) => (
                  <div
                    key={row.i}
                    className={`rounded px-2.5 py-0.5 whitespace-pre-wrap break-words ${
                      row.isCritical
                        ? 'border-l-2 border-[var(--hs-rose)] bg-[var(--hs-rose-soft)] text-[var(--hs-text)]'
                        : row.isMeta
                          ? 'border-l-2 border-[var(--hs-accent)] bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                          : row.isVerbatim
                            ? 'text-[var(--hs-text)]'
                            : 'text-[var(--hs-text-muted)]'
                    }`}
                  >
                    {row.line || ' '}
                  </div>
                ))}
              </div>
            )}

            {outputTab === 'signals' && (
              <div className="flex flex-col gap-2.5">
                {result.preservedSignals.length === 0 ? (
                  <div className="flex h-64 flex-col items-center justify-center gap-2 text-center text-xs text-[var(--hs-text-muted)]">
                    <ShieldCheck className="h-8 w-8 opacity-40" />
                    <p>No folded signals required annotation for this payload.</p>
                  </div>
                ) : (
                  result.preservedSignals.map((sig, idx) => (
                    <div
                      key={`${sig.label}-${idx}`}
                      className="hs-panel flex flex-col gap-1.5 p-3"
                    >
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
              <div className="flex flex-col gap-2.5">
                {result.stages.map((st, idx) => (
                  <div
                    key={st.stage}
                    className="hs-panel flex flex-col gap-1.5 p-3"
                  >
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
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-4 py-2 text-[11px] text-[var(--hs-text-muted)]">
            <div className="flex items-center gap-2">
              {result.vaultRef ? (
                <button
                  type="button"
                  onClick={() => onOpenVault(result.vaultRef!.refId)}
                  className="inline-flex items-center gap-1 font-mono text-[var(--hs-cyan)] hover:underline"
                >
                  <Database className="h-3 w-3" /> Vault: {result.vaultRef.refId}
                </button>
              ) : (
                <span>Vault: unmodified</span>
              )}
            </div>
            <span className="font-mono tabular-nums">
              {result.tokensAfter.toLocaleString()} tok · {result.latencyMs.toFixed(2)} ms
            </span>
          </div>
        </section>
      </div>

      {/* Live API & SDK Integration Snippet */}
      <div className="hs-card-flat overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hs-border)] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[var(--hs-accent)]" />
            <span className="text-xs font-semibold text-[var(--hs-text)]">
              Call This Exact Compression via API, SDK, or MCP
            </span>
            <div className="ml-2 flex items-center gap-1">
              {(['curl', 'ts', 'mcp'] as SnippetTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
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
          <CopyButton value={apiSnippet} label="Copy snippet" />
        </div>
        <pre className="hs-scroller overflow-x-auto bg-[var(--hs-code-bg)] p-4 font-mono text-[11.5px] leading-relaxed text-[var(--hs-text)]">
          {apiSnippet}
        </pre>
      </div>
    </div>
  );
}
