import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  Download,
  FileUp,
  Gauge,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  estimateTokens,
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
import { PROMPT_STARTERS } from '../data/promptStarters';
import type { PromptStarter } from '../data/promptStarters';
import type { ApiHealthState } from '../hooks/useApiHealth';
import { Badge, CopyButton } from './UiPrimitives';

type ShortenStrength = 'gentle' | 'balanced' | 'short';
type ResultOrigin = 'local' | 'llm';
type AdvancedTab = 'diff' | 'signals' | 'trace' | 'snippet';
type SnippetTab = 'shorten' | 'curl' | 'ts' | 'mcp';

interface LlmResultState {
  provider: string;
  model: string;
  revisedText: string;
  changeSummary: string[];
  tokensBefore: number;
  tokensAfter: number;
  tokensSaved: number;
  compressionPct: number;
  latencyMs: number;
  usage: {
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
  };
  warning: string;
}

interface StudioViewProps {
  input: string;
  onInputChange: (val: string) => void;
  goals: string;
  onGoalsChange: (val: string) => void;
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
  onSelectStarter: (starter: PromptStarter) => void;
  result: CompressionResult;
  apiHealth: ApiHealthState;
  onSaveRun: (override?: {
    label: string;
    tokensBefore: number;
    tokensAfter: number;
    tokensSaved: number;
    compressionPct: number;
    latencyMs: number;
    engine: `LLM:${string}`;
  }) => void;
  onOpenVault: (refId: string) => void;
  onOpenCacheAligner: () => void;
  onOpenSetupGuide: () => void;
  onToast: (msg: string) => void;
}

const LOCAL_API_BYTE_LIMIT = 500_000;
const LLM_BYTE_LIMIT = 24_000;
const DIFF_LINE_CAP = 180;

export function StudioView({
  input,
  onInputChange,
  goals,
  onGoalsChange,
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
  onSelectStarter,
  result,
  apiHealth,
  onSaveRun,
  onOpenVault,
  onOpenCacheAligner,
  onOpenSetupGuide,
  onToast,
}: StudioViewProps) {
  const [strength, setStrength] = useState<ShortenStrength>('balanced');
  const [resultOrigin, setResultOrigin] = useState<ResultOrigin>('local');
  const [llmLoading, setLlmLoading] = useState(false);
  const [llmError, setLlmError] = useState<{ code?: string; message: string } | null>(null);
  const [llmResult, setLlmResult] = useState<LlmResultState | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [advancedTab, setAdvancedTab] = useState<AdvancedTab>('diff');
  const [snippetTab, setSnippetTab] = useState<SnippetTab>('shorten');
  const [savedToast, setSavedToast] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [warmTiming, setWarmTiming] = useState<{ key: string; stats: TimingStats } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isEmpty = !input.trim();
  const inputBytes = useMemo(() => utf8ByteLength(input), [input]);
  const exceedsLlmLimit = inputBytes > LLM_BYTE_LIMIT;
  const exceedsLocalApiLimit = inputBytes > LOCAL_API_BYTE_LIMIT;
  const inputTokensEst =
    resultOrigin === 'llm' && llmResult ? llmResult.tokensBefore : result.tokensBefore;
  const model = getModelPricing(modelId);

  const llmConfigured = apiHealth.status === 'online' && apiHealth.llm?.configured === true;
  const llmUnconfigured = apiHealth.status === 'online' && apiHealth.llm?.configured === false;

  const timingKey = `${input.length}:${result.engine}:${mode}:${modelId}:${forceKind}:${targetBudget}`;
  const activeWarmStats = warmTiming && warmTiming.key === timingKey ? warmTiming.stats : null;

  const handleShortenWithAi = async () => {
    if (isEmpty) return;
    if (exceedsLlmLimit) {
      setResultOrigin('llm');
      setLlmError({
        code: 'PAYLOAD_TOO_LARGE',
        message: `This text is ${inputBytes.toLocaleString()} bytes, over the ${LLM_BYTE_LIMIT.toLocaleString()}-byte AI limit. Use Quick Local Trim for very large files or logs.`,
      });
      return;
    }

    setResultOrigin('llm');
    setLlmLoading(true);
    setLlmError(null);
    setLlmResult(null);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 35_000);

    try {
      const res = await fetch('/api/shorten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          input,
          preserveGoals: goals.trim() || undefined,
          strength,
        }),
      });

      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setLlmError({
          code: 'SERVER_UNAVAILABLE',
          message:
            'The AI rewrite endpoint (/api/shorten) is not reachable here. If running locally with Vite, deploy to Vercel or use Quick Local Trim.',
        });
        return;
      }

      const data = (await res.json()) as {
        ok?: boolean;
        code?: string;
        error?: string;
        provider?: string;
        model?: string;
        revisedText?: string;
        changeSummary?: string[];
        tokensBefore?: number;
        tokensAfter?: number;
        tokensSaved?: number;
        compressionPct?: number;
        latencyMs?: number;
        usage?: {
          inputTokens: number | null;
          outputTokens: number | null;
          totalTokens: number | null;
        };
        warning?: string;
      };

      if (!res.ok || !data.ok || typeof data.revisedText !== 'string') {
        setLlmError({
          code: data.code,
          message: data.error ?? `AI request failed (HTTP ${res.status}).`,
        });
        return;
      }

      setLlmResult({
        provider: data.provider ?? 'configured provider',
        model: data.model ?? 'default model',
        revisedText: data.revisedText,
        changeSummary: Array.isArray(data.changeSummary) ? data.changeSummary : [],
        tokensBefore: data.tokensBefore ?? inputTokensEst,
        tokensAfter: data.tokensAfter ?? estimateTokens(data.revisedText),
        tokensSaved: data.tokensSaved ?? 0,
        compressionPct: data.compressionPct ?? 0,
        latencyMs: data.latencyMs ?? 0,
        usage: data.usage ?? { inputTokens: null, outputTokens: null, totalTokens: null },
        warning:
          data.warning ??
          'AI rewrites can change meaning, numbers, or rules. Always review before using.',
      });
      onToast(`Shortened with ${data.provider ?? 'AI'} (${data.compressionPct ?? 0}% est. saved)`);
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      setLlmError({
        code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
        message: isTimeout
          ? 'The AI request took too long and timed out. Try shorter text or Quick Local Trim.'
          : 'Could not reach the server. Check your internet connection or use Quick Local Trim.',
      });
    } finally {
      window.clearTimeout(timer);
      setLlmLoading(false);
    }
  };

  const handleQuickLocalTrim = () => {
    setResultOrigin('local');
    setLlmError(null);
    if (!isEmpty) {
      onToast(
        result.compressionPct > 0
          ? `Trimmed locally in browser (−${result.compressionPct}% est.)`
          : 'Checked locally — text kept unchanged for safety'
      );
    }
  };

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
      `Warm median: ${measured.timing.medianMs.toFixed(2)} ms (p95 ${measured.timing.p95Ms.toFixed(2)} ms)`
    );
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    if (file.size > 2_000_000) {
      setUploadError(
        `File "${file.name}" is ${(file.size / 1_000_000).toFixed(2)} MB. Browser uploads are capped at 2 MB.`
      );
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      setUploadError(`Could not read "${file.name}". Please use a UTF-8 text file.`);
    };
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onInputChange(reader.result);
        setResultOrigin('local');
        setLlmResult(null);
        setLlmError(null);
        onToast(`Loaded ${file.name} (${utf8ByteLength(reader.result).toLocaleString()} bytes)`);
      }
    };
    reader.readAsText(file);
  };

  const activeOutputText =
    resultOrigin === 'llm' && llmResult ? llmResult.revisedText : result.compressed;
  const activeTokensBefore =
    resultOrigin === 'llm' && llmResult ? llmResult.tokensBefore : result.tokensBefore;
  const activeTokensAfter =
    resultOrigin === 'llm' && llmResult ? llmResult.tokensAfter : result.tokensAfter;
  const activeTokensSaved =
    resultOrigin === 'llm' && llmResult ? llmResult.tokensSaved : result.tokensSaved;
  const activePct =
    resultOrigin === 'llm' && llmResult ? llmResult.compressionPct : result.compressionPct;

  const handleDownload = () => {
    if (!activeOutputText.trim()) return;
    const blob = new Blob([activeOutputText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      resultOrigin === 'llm' ? 'headspace-ai-shortened.txt' : `headspace-local-${result.contentKind}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Downloaded shortened text');
  };

  const handleSave = () => {
    if (isEmpty) return;
    if (resultOrigin === 'llm' && llmResult) {
      onSaveRun({
        label: `AI rewrite (${llmResult.provider})`,
        tokensBefore: llmResult.tokensBefore,
        tokensAfter: llmResult.tokensAfter,
        tokensSaved: llmResult.tokensSaved,
        compressionPct: llmResult.compressionPct,
        latencyMs: llmResult.latencyMs,
        engine: `LLM:${llmResult.provider}`,
      });
    } else {
      onSaveRun();
    }
    setSavedToast(true);
    onToast('Saved privately to Saved (Past runs & Original backups)');
    setTimeout(() => setSavedToast(false), 1600);
  };

  const allCompressedLines = useMemo(
    () => (isEmpty ? [] : result.compressed.split('\n')),
    [isEmpty, result.compressed]
  );

  const diffLines = useMemo(() => {
    if (isEmpty) return [];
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
      return { line, num: i + 1, isMeta, isCritical };
    });
  }, [isEmpty, allCompressedLines]);

  const diffTruncatedCount = Math.max(0, allCompressedLines.length - DIFF_LINE_CAP);

  const apiSnippet = useMemo(() => {
    const samplePreview = (input || 'Please shorten this draft prompt.').slice(0, 100);
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://headspace-ai.vercel.app';
    if (snippetTab === 'shorten') {
      const body = JSON.stringify({
        input: samplePreview.length < input.length ? `${samplePreview}...` : samplePreview,
        preserveGoals: goals.trim() || undefined,
        strength,
      }).replace(/'/g, `'\\''`);
      return `curl -X POST ${origin}/api/shorten \\\n  -H "Content-Type: application/json" \\\n  -d '${body}'`;
    }
    if (snippetTab === 'curl') {
      const body = JSON.stringify({
        input: samplePreview.length < input.length ? `${samplePreview}...` : samplePreview,
        mode,
        modelId,
        outputShaper,
      }).replace(/'/g, `'\\''`);
      return `curl -X POST ${origin}/api/compress \\\n  -H "Content-Type: application/json" \\\n  -d '${body}'`;
    }
    if (snippetTab === 'ts') {
      return `import { compress } from './src/engine';

const result = compress(rawText, {
  mode: '${mode}',
  modelId: '${modelId}',
  ${targetBudget > 0 ? `targetBudget: ${targetBudget},\n  ` : ''}outputShaper: ${outputShaper},
  verbosityLevel: ${verbosityLevel},
});
console.log(\`Estimated tokens saved: \${result.tokensSaved} (\${result.compressionPct}%)\`);`;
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
  }, [input, goals, strength, mode, modelId, targetBudget, outputShaper, verbosityLevel, snippetTab, result]);

  const retainedPct =
    activeTokensBefore > 0
      ? Math.max(0, Math.min(100, (activeTokensAfter / activeTokensBefore) * 100))
      : 0;

  return (
    <div className="hs-fade-in flex flex-col gap-4 min-w-0">
      {/* Simple Beginner Hero: What can I do here? */}
      <section className="hs-card-flat flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <Badge tone="accent">
                <Sparkles className="h-3 w-3" aria-hidden="true" /> What can I do here?
              </Badge>
              {apiHealth.status === 'checking' && (
                <Badge tone="cyan">Checking AI setup…</Badge>
              )}
              {llmConfigured && (
                <Badge tone="accent">
                  AI ready · {apiHealth.llm?.provider}
                  {apiHealth.llm?.model ? ` (${apiHealth.llm.model})` : ''}
                </Badge>
              )}
              {llmUnconfigured && (
                <Badge tone="amber">AI model not set up yet</Badge>
              )}
              {apiHealth.status === 'offline' && (
                <Badge tone="neutral">Local mode only (server unreachable)</Badge>
              )}
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--hs-text)] sm:text-2xl">
              Shorten a long prompt without losing your goal
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--hs-text-muted)]">
              Paste your draft prompt (or choose a starter example below). Ask a real AI model to
              tighten it, or use <strong className="text-[var(--hs-text)]">Quick Local Trim</strong>{' '}
              to shrink repetitive text directly in your browser without sending anything out.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={isEmpty}
            title="Saves this comparison and your original text privately inside this browser."
            className="hs-btn-ghost inline-flex shrink-0 items-center gap-1.5 self-start px-3 py-2 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {savedToast ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--hs-accent)]" aria-hidden="true" /> Saved
              </>
            ) : (
              <>
                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" /> Save Copy
              </>
            )}
          </button>
        </div>

        {/* 3-Step Guided Flow */}
        <ol className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
          <li className="flex items-center gap-2.5 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-2">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--hs-accent-soft)] font-mono text-[10px] font-bold text-[var(--hs-accent)]">
              1
            </span>
            <span className="text-[var(--hs-text-muted)]">
              <strong className="text-[var(--hs-text)]">Paste text</strong> or pick a starter example
            </span>
          </li>
          <li className="flex items-center gap-2.5 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-2">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--hs-accent-soft)] font-mono text-[10px] font-bold text-[var(--hs-accent)]">
              2
            </span>
            <span className="text-[var(--hs-text-muted)]">
              <strong className="text-[var(--hs-text)]">Click Shorten with AI</strong> or Quick Local Trim
            </span>
          </li>
          <li className="flex items-center gap-2.5 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-2">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--hs-accent-soft)] font-mono text-[10px] font-bold text-[var(--hs-accent)]">
              3
            </span>
            <span className="text-[var(--hs-text-muted)]">
              <strong className="text-[var(--hs-text)]">Compare &amp; copy</strong> — review before sending
            </span>
          </li>
        </ol>

        {/* Honest Unconfigured Setup Banner (only shown when server reports no API key) */}
        {llmUnconfigured && (
          <div
            role="status"
            className="flex flex-col gap-2 rounded-xl border border-[color-mix(in_srgb,var(--hs-amber)_35%,transparent)] bg-[var(--hs-amber-soft)] px-3.5 py-2.5 text-xs text-[var(--hs-text)] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2 min-w-0">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hs-amber)]" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong className="text-[var(--hs-amber)]">Live AI is not configured yet.</strong>{' '}
                The site owner needs to add <code className="font-mono">OPENAI_API_KEY</code>,{' '}
                <code className="font-mono">ANTHROPIC_API_KEY</code>, or{' '}
                <code className="font-mono">GEMINI_API_KEY</code> in Vercel Environment Variables.
                Until then, <strong>Quick Local Trim</strong> works right now in your browser.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onOpenSetupGuide}
                className="hs-btn-ghost px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
              >
                Setup steps
              </button>
              <button
                type="button"
                onClick={apiHealth.recheck}
                className="hs-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px] whitespace-nowrap"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" /> Recheck
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Plain Starter Examples Row */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[var(--hs-text-dim)]">Starter examples:</span>
        {PROMPT_STARTERS.map((starter) => {
          const active = starter.id === activePresetId;
          return (
            <button
              key={starter.id}
              type="button"
              aria-pressed={active}
              title={starter.summary}
              onClick={() => {
                setUploadError(null);
                setLlmResult(null);
                setLlmError(null);
                onSelectStarter(starter);
                onToast(`Loaded "${starter.label}"`);
              }}
              className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                  : 'border-[var(--hs-border)] bg-[var(--hs-surface)] text-[var(--hs-text-muted)] hover:border-[var(--hs-border-strong)] hover:text-[var(--hs-text)]'
              }`}
            >
              {starter.label}
            </button>
          );
        })}

        <input
          ref={fileRef}
          type="file"
          accept=".txt,.md,.log,.json,.ts,.tsx,.js,.py,.diff,.patch,.csv"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="hs-btn-ghost ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
        >
          <FileUp className="h-3.5 w-3.5" aria-hidden="true" /> Open file
        </button>
      </div>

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

      {/* Focused Side-by-Side Workspace */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 min-w-0">
        {/* LEFT: Original Draft & Primary Actions */}
        <section className="hs-card flex min-w-0 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hs-border)] px-4 py-2.5">
            <label
              htmlFor="studio-raw-input"
              className="text-sm font-semibold text-[var(--hs-text)]"
            >
              1. Your original text
            </label>
            <div className="flex items-center gap-2">
              <span
                className="font-mono text-[11px] text-[var(--hs-text-dim)] tabular-nums"
                title="Tokens are small chunks of text (roughly 3–4 letters each) that AI models count and bill for. Uses the selected model profile in Advanced details."
              >
                ~{inputTokensEst.toLocaleString()} tokens
              </span>
              <button
                type="button"
                disabled={!input}
                onClick={() => {
                  onInputChange('');
                  setLlmResult(null);
                  setLlmError(null);
                  setUploadError(null);
                }}
                className="hs-btn-ghost px-2.5 py-1 text-xs disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Clear
              </button>
            </div>
          </div>

          <div
            className="flex flex-col gap-3 p-4"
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
              placeholder="Paste a prompt, email draft, instructions, or drop a text file here..."
              className="hs-input hs-scroller min-h-[240px] h-[300px] w-full resize-y p-3.5 text-sm leading-relaxed"
            />

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="studio-goals-input"
                className="text-xs font-medium text-[var(--hs-text-muted)]"
              >
                Goals to keep <span className="text-[var(--hs-text-dim)]">(optional, used by AI)</span>
              </label>
              <input
                id="studio-goals-input"
                type="text"
                value={goals}
                onChange={(e) => onGoalsChange(e.target.value)}
                placeholder="e.g. Keep the deadline, friendly tone, and 5-bullet format"
                className="hs-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span id="strength-label" className="text-xs font-medium text-[var(--hs-text-muted)]">
                How short? <span className="text-[var(--hs-text-dim)]">(for AI rewrite)</span>
              </span>
              <div
                role="group"
                aria-labelledby="strength-label"
                className="grid grid-cols-3 gap-1.5 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-1"
              >
                {(
                  [
                    { id: 'gentle', label: 'Slightly shorter' },
                    { id: 'balanced', label: 'Balanced' },
                    { id: 'short', label: 'Much shorter' },
                  ] as Array<{ id: ShortenStrength; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={strength === opt.id}
                    onClick={() => setStrength(opt.id)}
                    className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      strength === opt.id
                        ? 'bg-[var(--hs-surface)] text-[var(--hs-text)] shadow-xs border border-[var(--hs-border-strong)]'
                        : 'border border-transparent text-[var(--hs-text-muted)] hover:text-[var(--hs-text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clear Dual Actions */}
            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <button
                type="button"
                onClick={handleShortenWithAi}
                disabled={isEmpty || llmLoading || !llmConfigured || exceedsLlmLimit}
                className="hs-btn-primary inline-flex flex-1 items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {llmLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Asking AI…
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" aria-hidden="true" /> Shorten with AI
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleQuickLocalTrim}
                disabled={isEmpty}
                className="hs-btn-ghost inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Zap className="h-4 w-4 text-[var(--hs-cyan)]" aria-hidden="true" /> Quick Local Trim
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-[var(--hs-text-dim)]">
              <strong className="text-[var(--hs-text-muted)]">Privacy choice:</strong>{' '}
              <strong>Shorten with AI</strong> sends the text above and your goals to the server’s
              configured provider
              {llmConfigured && apiHealth.llm?.provider ? ` (${apiHealth.llm.provider})` : ''}.{' '}
              <strong>Quick Local Trim</strong> runs completely in your browser and never uploads
              your text.
            </p>
            {exceedsLlmLimit && (
              <p className="text-[11px] text-[var(--hs-amber)]">
                Text is over the {LLM_BYTE_LIMIT.toLocaleString()}-byte limit for AI rewrites; use{' '}
                <strong>Quick Local Trim</strong> instead.
              </p>
            )}
          </div>
        </section>

        {/* RIGHT: Revised Output & Simple Comparison */}
        <section className="hs-card flex min-w-0 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hs-border)] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="text-sm font-semibold text-[var(--hs-text)]">2. Shortened result</h2>
              {resultOrigin === 'llm' ? (
                <Badge tone="accent">
                  AI Rewrite{llmResult ? ` · ${llmResult.provider}` : ''}
                </Badge>
              ) : (
                <Badge tone="cyan">Local Trim · Browser only</Badge>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <CopyButton
                value={activeOutputText}
                label="Copy"
                disabled={isEmpty || (resultOrigin === 'llm' && !llmResult)}
                onCopied={() => onToast('Copied shortened text')}
              />
              <button
                type="button"
                disabled={isEmpty || (resultOrigin === 'llm' && !llmResult)}
                onClick={handleDownload}
                aria-label="Download shortened text"
                title="Download shortened text"
                className="hs-btn-ghost inline-flex items-center p-1.5 text-xs disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-4">
            {/* Compact Estimated Token Comparison Bar */}
            {!isEmpty && !(resultOrigin === 'llm' && (llmLoading || llmError || !llmResult)) && (
              <div className="rounded-xl border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[var(--hs-text-muted)]">Estimated tokens</span>
                    <ArrowRight className="h-3 w-3 text-[var(--hs-text-dim)]" aria-hidden="true" />
                    <span className="font-mono font-semibold text-[var(--hs-text)] tabular-nums">
                      {activeTokensBefore.toLocaleString()} → {activeTokensAfter.toLocaleString()}
                    </span>
                  </div>
                  <Badge tone={activeTokensSaved > 0 ? 'accent' : 'neutral'}>
                    {activeTokensSaved > 0
                      ? `−${activePct}% (~${activeTokensSaved.toLocaleString()} saved)`
                      : '0% change (kept as-is)'}
                  </Badge>
                </div>
                <div
                  className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--hs-code-bg)]"
                  role="img"
                  aria-label={`Approximately ${Math.round(retainedPct)}% of original tokens remaining`}
                >
                  <div
                    className="h-full bg-[var(--hs-cyan)] motion-safe:transition-all"
                    style={{ width: `${retainedPct}%` }}
                  />
                  <div
                    className="h-full bg-[var(--hs-accent)] motion-safe:transition-all"
                    style={{ width: `${Math.max(0, 100 - retainedPct)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[10.5px] text-[var(--hs-text-dim)]">
                  A <strong>token</strong> is roughly 3–4 letters (AI billing unit). Counts here are estimates.
                </p>
              </div>
            )}

            {/* Loading / Error / Empty / Result States */}
            {resultOrigin === 'llm' && llmLoading ? (
              <div className="flex flex-1 min-h-[260px] flex-col items-center justify-center gap-2 text-center text-sm text-[var(--hs-text-muted)]">
                <Loader2 className="h-7 w-7 animate-spin text-[var(--hs-accent)]" aria-hidden="true" />
                <p className="font-medium text-[var(--hs-text)]">Shortening with your AI model…</p>
                <p className="max-w-xs text-xs">
                  Keeping your stated goals and summarizing what changed.
                </p>
              </div>
            ) : resultOrigin === 'llm' && llmError ? (
              <div
                role="alert"
                className="flex flex-1 min-h-[220px] flex-col items-start justify-center gap-3 rounded-xl border border-[color-mix(in_srgb,var(--hs-rose)_35%,transparent)] bg-[var(--hs-rose-soft)] p-5"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--hs-rose)]">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  AI rewrite did not succeed
                </div>
                <p className="text-xs leading-relaxed text-[var(--hs-text)]">{llmError.message}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleQuickLocalTrim}
                    className="hs-btn-ghost px-3 py-1.5 text-xs font-medium"
                  >
                    Use Quick Local Trim instead
                  </button>
                  {llmError.code === 'LLM_NOT_CONFIGURED' && (
                    <button
                      type="button"
                      onClick={onOpenSetupGuide}
                      className="hs-btn-ghost px-3 py-1.5 text-xs font-medium"
                    >
                      View setup instructions
                    </button>
                  )}
                </div>
              </div>
            ) : isEmpty ? (
              <div className="flex flex-1 min-h-[260px] flex-col items-center justify-center gap-2 text-center text-xs text-[var(--hs-text-muted)]">
                <Sparkles className="h-7 w-7 opacity-40" aria-hidden="true" />
                <p className="font-medium text-[var(--hs-text)]">Nothing here yet</p>
                <p className="max-w-xs">
                  Paste text on the left or pick a starter example above to compare before and after.
                </p>
              </div>
            ) : resultOrigin === 'llm' && llmResult ? (
              <>
                <pre className="hs-scroller min-h-[190px] flex-1 max-h-[340px] overflow-auto rounded-xl border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-3.5 text-sm leading-relaxed text-[var(--hs-text)] whitespace-pre-wrap break-words font-sans">
                  {llmResult.revisedText}
                </pre>

                {llmResult.changeSummary.length > 0 && (
                  <div className="rounded-xl border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] p-3 text-xs">
                    <div className="mb-1.5 font-semibold text-[var(--hs-text)]">What changed</div>
                    <ul className="list-disc space-y-1 pl-4 text-[var(--hs-text-muted)]">
                      {llmResult.changeSummary.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex items-start gap-2 rounded-lg border border-[color-mix(in_srgb,var(--hs-amber)_30%,transparent)] bg-[var(--hs-amber-soft)] px-3 py-2 text-[11px] text-[var(--hs-text)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--hs-amber)]" aria-hidden="true" />
                  <span>{llmResult.warning}</span>
                </div>
              </>
            ) : (
              <>
                {result.skippedReason && (
                  <div className="rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-2.5 text-xs text-[var(--hs-text-muted)] leading-relaxed">
                    <strong className="text-[var(--hs-text)]">Kept unchanged for safety:</strong>{' '}
                    This looks like short, non-repetitive prose. Quick Local Trim works best on
                    repeated logs, JSON, code, or long drafts.
                    {llmConfigured
                      ? ' Click Shorten with AI above to rewrite it with an LLM.'
                      : ' Once an AI key is configured on the server, Shorten with AI can rewrite normal prompts like this.'}
                  </div>
                )}

                <pre className="hs-scroller min-h-[190px] flex-1 max-h-[340px] overflow-auto rounded-xl border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-3.5 text-[12.5px] leading-relaxed text-[var(--hs-text)] whitespace-pre-wrap break-words font-mono">
                  {result.compressed}
                </pre>

                <div className="flex items-start gap-2 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-3 py-2 text-[11px] text-[var(--hs-text-dim)]">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--hs-cyan)]" aria-hidden="true" />
                  <span>
                    Rule-based local trim never sends your text away, and{' '}
                    <strong className="text-[var(--hs-text-muted)]">
                      cannot guarantee full meaning preservation
                    </strong>
                    . Always inspect important output before using it.
                  </span>
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Collapsible Advanced Details (keeps first-time screen calm and jargon-free) */}
      <div className="hs-card-flat overflow-hidden min-w-0">
        <button
          type="button"
          aria-expanded={showAdvanced}
          aria-controls="advanced-details-panel"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--hs-surface-hover)] transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            {showAdvanced ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--hs-accent)]" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--hs-text-dim)]" aria-hidden="true" />
            )}
            <span className="text-sm font-semibold text-[var(--hs-text)]">Advanced details</span>
            <span className="hidden truncate text-xs text-[var(--hs-text-dim)] sm:inline">
              Technical samples, local engine settings, pricing estimates, diff &amp; developer snippets
            </span>
          </div>
          <Badge tone="neutral">{showAdvanced ? 'Hide' : 'Show'}</Badge>
        </button>

        {showAdvanced && (
          <div
            id="advanced-details-panel"
            className="flex flex-col gap-4 border-t border-[var(--hs-border)] p-4"
          >
            {/* Technical Presets */}
            <div className="flex flex-col gap-2">
              <div className="text-xs font-semibold text-[var(--hs-text)]">
                Technical examples (best for Quick Local Trim)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_SCENARIOS.map((preset) => {
                  const active = preset.id === activePresetId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      title={preset.description}
                      onClick={() => {
                        setResultOrigin('local');
                        setLlmResult(null);
                        setLlmError(null);
                        onSelectPreset(preset);
                        onToast(`Loaded ${preset.title} (local mode)`);
                      }}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[var(--hs-cyan)] bg-[var(--hs-cyan-soft)] text-[var(--hs-cyan)]'
                          : 'border-[var(--hs-border)] bg-[var(--hs-surface)] text-[var(--hs-text-muted)] hover:text-[var(--hs-text)]'
                      }`}
                    >
                      {preset.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean 2-3 Column Engine Settings Grid (prevents select truncation!) */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
                  Local trim strength
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-0.5">
                  {(['safe', 'balanced', 'aggressive'] as CompressionMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={mode === m}
                      onClick={() => onModeChange(m)}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium capitalize ${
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

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="adv-model-select"
                  className="text-[11px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]"
                >
                  Cost estimate profile ({PRICING_SNAPSHOT_DATE})
                </label>
                <select
                  id="adv-model-select"
                  value={modelId}
                  onChange={(e) => onModelChange(e.target.value)}
                  className="hs-input w-full px-2.5 py-2 text-xs"
                >
                  {MODEL_CATALOG.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.provider} · {m.label} (${m.inputPerMillion}/M est.)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="adv-router-select"
                  className="text-[11px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]"
                >
                  Local content detector
                </label>
                <select
                  id="adv-router-select"
                  value={forceKind}
                  onChange={(e) => onForceKindChange(e.target.value as ContentKind | 'auto')}
                  className="hs-input w-full px-2.5 py-2 text-xs"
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

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label
                    htmlFor="adv-budget-range"
                    className="font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]"
                  >
                    Target token ceiling
                  </label>
                  <span className="font-mono text-[var(--hs-text-muted)]">
                    {targetBudget === 0 ? 'Auto' : `${targetBudget} tok`}
                  </span>
                </div>
                <input
                  id="adv-budget-range"
                  type="range"
                  min={0}
                  max={1500}
                  step={50}
                  value={targetBudget}
                  onChange={(e) => onTargetBudgetChange(Number(e.target.value))}
                  className="accent-emerald mt-2 w-full"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="adv-output-shaper"
                    className="text-[11px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]"
                  >
                    Add brevity hint (Output Shaper)
                  </label>
                  <input
                    id="adv-output-shaper"
                    type="checkbox"
                    checked={outputShaper}
                    onChange={(e) => onOutputShaperChange(e.target.checked)}
                    className="accent-emerald h-3.5 w-3.5"
                  />
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-0.5">
                  {([1, 2, 3] as Array<1 | 2 | 3>).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      disabled={!outputShaper}
                      onClick={() => onVerbosityLevelChange(lvl)}
                      className={`rounded-md px-1.5 py-1 text-xs font-medium disabled:opacity-40 ${
                        verbosityLevel === lvl && outputShaper
                          ? 'bg-[var(--hs-cyan-soft)] text-[var(--hs-cyan)]'
                          : 'text-[var(--hs-text-muted)]'
                      }`}
                    >
                      L{lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Engine Metrics Summary */}
              <div className="flex flex-col justify-between gap-1.5 rounded-lg border border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--hs-text-dim)]">Engine</span>
                  <span className="font-mono font-semibold text-[var(--hs-cyan)]">{result.engine}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--hs-text-dim)]">Est. saved / 1K calls</span>
                  <span className="font-mono text-[var(--hs-accent)]">
                    {formatUsd(result.estimatedSavedPer1kUsd)} ({model.label})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--hs-text-dim)]">
                    {activeWarmStats ? 'Warm median' : 'Browser 1-run time'}
                  </span>
                  <button
                    type="button"
                    onClick={handleMeasureWarm}
                    className="inline-flex items-center gap-1 font-mono text-[var(--hs-text)] hover:text-[var(--hs-accent)]"
                  >
                    <Gauge className="h-3 w-3" aria-hidden="true" />
                    {activeWarmStats
                      ? `${activeWarmStats.medianMs.toFixed(2)} ms`
                      : `${result.latencyMs.toFixed(2)} ms`}
                  </button>
                </div>
              </div>
            </div>

            {exceedsLocalApiLimit && (
              <div className="rounded-lg border border-[color-mix(in_srgb,var(--hs-amber)_35%,transparent)] bg-[var(--hs-amber-soft)] px-3 py-2 text-xs text-[var(--hs-amber)]">
                Payload is {inputBytes.toLocaleString()} bytes — works in browser, exceeds the 500,000-byte remote <code className="font-mono">/api/compress</code> cap.
              </div>
            )}

            {/* Links to Related Tools */}
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--hs-text-muted)]">
              {result.vaultRef && !isEmpty && (
                <button
                  type="button"
                  onClick={() => onOpenVault(result.vaultRef!.refId)}
                  className="inline-flex items-center gap-1 font-mono text-[var(--hs-cyan)] hover:underline"
                >
                  <Database className="h-3.5 w-3.5" aria-hidden="true" /> Saved Original: {result.vaultRef.refId}
                </button>
              )}
              {result.cacheReport.issues.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenCacheAligner}
                  className="text-[var(--hs-amber)] hover:underline"
                >
                  {result.cacheReport.issues.length} prompt-reuse alerts →
                </button>
              )}
              <span className="inline-flex items-center gap-1">
                <Activity className="h-3.5 w-3.5" aria-hidden="true" /> {inputBytes.toLocaleString()} UTF-8 bytes
              </span>
            </div>

            {/* Technical Tabs: Diff / Signals / Trace / Developer Snippet */}
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Advanced inspector tabs">
                {(
                  [
                    { id: 'diff', label: 'Diff View' },
                    { id: 'signals', label: `Signals Kept (${result.preservedSignals.length})` },
                    { id: 'trace', label: 'Step Trace' },
                    { id: 'snippet', label: 'Developer Snippet' },
                  ] as Array<{ id: AdvancedTab; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={advancedTab === t.id}
                    onClick={() => setAdvancedTab(t.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      advancedTab === t.id
                        ? 'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)] border border-[var(--hs-accent-border)]'
                        : 'border border-transparent text-[var(--hs-text-muted)] hover:bg-[var(--hs-surface-hover)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {advancedTab === 'diff' && (
                <div className="overflow-hidden rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] font-mono text-[11.5px] leading-relaxed max-h-[260px] overflow-y-auto hs-scroller">
                  {diffLines.length === 0 ? (
                    <p className="p-4 text-xs text-[var(--hs-text-muted)]">No output to inspect.</p>
                  ) : (
                    diffLines.map((row) => (
                      <div
                        key={row.num}
                        className={`flex gap-3 px-2.5 py-0.5 whitespace-pre-wrap break-words ${
                          row.isCritical
                            ? 'border-l-2 border-[var(--hs-rose)] bg-[var(--hs-rose-soft)]'
                            : row.isMeta
                              ? 'border-l-2 border-[var(--hs-accent)] bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                              : 'border-l-2 border-transparent'
                        }`}
                      >
                        <span className="w-7 shrink-0 select-none text-right text-[var(--hs-text-dim)] tabular-nums">
                          {row.num}
                        </span>
                        <span className="min-w-0 flex-1">{row.line || ' '}</span>
                      </div>
                    ))
                  )}
                  {diffTruncatedCount > 0 && (
                    <p className="px-3 py-2 text-[11px] text-[var(--hs-text-muted)]">
                      Showing first {DIFF_LINE_CAP} of {allCompressedLines.length} lines.
                    </p>
                  )}
                </div>
              )}

              {advancedTab === 'signals' && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {result.preservedSignals.length === 0 ? (
                    <p className="text-xs text-[var(--hs-text-muted)]">
                      No folded signals needed annotation for this text.
                    </p>
                  ) : (
                    result.preservedSignals.map((sig, idx) => (
                      <div key={`${sig.label}-${idx}`} className="hs-panel p-2.5 text-xs">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <Badge tone={sig.kind === 'fatal' || sig.kind === 'error' ? 'rose' : 'accent'}>
                            {sig.kind.toUpperCase()}
                          </Badge>
                          <span className="text-[11px] text-[var(--hs-text-muted)]">{sig.label}</span>
                        </div>
                        <code className="block truncate rounded bg-[var(--hs-code-bg)] px-2 py-1 text-[11px]">
                          {sig.excerpt}
                        </code>
                      </div>
                    ))
                  )}
                </div>
              )}

              {advancedTab === 'trace' && (
                <div className="flex flex-col gap-1.5">
                  {result.stages.map((st, idx) => (
                    <div key={st.stage} className="hs-panel flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-[var(--hs-text-dim)]">{idx + 1}.</span>
                        <span className="font-semibold text-[var(--hs-text)]">{st.stage}</span>
                        <span className="text-[11px] text-[var(--hs-text-dim)]">{st.engine}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--hs-text-muted)]">
                        {st.durationMs.toFixed(2)} ms · {st.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {advancedTab === 'snippet' && (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Terminal className="h-3.5 w-3.5 text-[var(--hs-accent)]" aria-hidden="true" />
                      {(['shorten', 'curl', 'ts', 'mcp'] as SnippetTab[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setSnippetTab(t)}
                          className={`rounded px-2 py-0.5 font-mono text-[11px] uppercase ${
                            snippetTab === t
                              ? 'bg-[var(--hs-cyan-soft)] text-[var(--hs-cyan)]'
                              : 'text-[var(--hs-text-dim)] hover:text-[var(--hs-text)]'
                          }`}
                        >
                          {t === 'shorten' ? 'AI API' : t === 'curl' ? 'Local API' : t}
                        </button>
                      ))}
                    </div>
                    <CopyButton value={apiSnippet} label="Copy snippet" />
                  </div>
                  <pre className="hs-scroller overflow-x-auto rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-3 font-mono text-[11.5px] leading-relaxed">
                    {apiSnippet}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
