import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Database,
  Github,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Workflow,
  X,
} from 'lucide-react';
import { compress, PRESET_SCENARIOS } from './engine';
import type {
  CompressionMode,
  ContentKind,
  PresetScenario,
  SessionHistoryItem,
  VaultEntry,
} from './engine';
import { StudioView } from './components/StudioView';
import { VaultView } from './components/VaultView';
import { CacheAlignerView } from './components/CacheAlignerView';
import { BenchmarksView } from './components/BenchmarksView';
import { ArchitectureView } from './components/ArchitectureView';
import { AnalyticsView } from './components/AnalyticsView';
import { DocsView } from './components/DocsView';

type NavId =
  | 'studio'
  | 'vault'
  | 'cache'
  | 'benchmarks'
  | 'architecture'
  | 'analytics'
  | 'docs';

const VAULT_STORAGE_KEY = 'headspace.vault.v1';
const HISTORY_STORAGE_KEY = 'headspace.history.v1';
const THEME_STORAGE_KEY = 'headspace.theme.v1';

const NAV_ITEMS: Array<{ id: NavId; label: string; icon: typeof Sparkles; hint: string }> = [
  { id: 'studio', label: 'Compression Studio', icon: Sparkles, hint: 'Live workbench' },
  { id: 'vault', label: 'Reversible Vault', icon: Database, hint: 'CCR snapshots' },
  { id: 'cache', label: 'Cache Aligner', icon: ShieldCheck, hint: 'KV-prefix audit' },
  { id: 'benchmarks', label: 'Benchmarks', icon: BarChart3, hint: 'Live suite & ROI' },
  { id: 'architecture', label: 'Architecture & API', icon: Workflow, hint: 'Pipeline & /api' },
  { id: 'analytics', label: 'Savings Analytics', icon: Activity, hint: 'Session ledger' },
  { id: 'docs', label: 'Glossary & FAQ', icon: BookOpen, hint: 'Terms & answers' },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const defaultPreset = PRESET_SCENARIOS[0];
  const [nav, setNav] = useState<NavId>('studio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const [activePresetId, setActivePresetId] = useState(defaultPreset.id);
  const [input, setInput] = useState(defaultPreset.payload);
  const [systemPrompt, setSystemPrompt] = useState(defaultPreset.systemPrompt);
  const [mode, setMode] = useState<CompressionMode>('balanced');
  const [modelId, setModelId] = useState('claude-sonnet-4');
  const [forceKind, setForceKind] = useState<ContentKind | 'auto'>('auto');
  const [targetBudget, setTargetBudget] = useState(0);
  const [outputShaper, setOutputShaper] = useState(true);
  const [verbosityLevel, setVerbosityLevel] = useState<1 | 2 | 3>(2);

  const [vaultEntries, setVaultEntries] = useState<VaultEntry[]>(() => {
    const stored = loadJson<VaultEntry[]>(VAULT_STORAGE_KEY, []);
    if (stored.length > 0) return stored;
    // Seed initial vault with the first preset so users can immediately inspect CCR
    const init = compress(defaultPreset.payload, {
      mode: 'balanced',
      modelId: 'claude-sonnet-4',
      enableVault: true,
    });
    if (!init.vaultRef) return [];
    return [
      {
        ...init.vaultRef,
        original: init.original,
        compressed: init.compressed,
        label: defaultPreset.title,
      },
    ];
  });
  const [selectedVaultRef, setSelectedVaultRef] = useState<string | null>(
    vaultEntries[0]?.refId ?? null
  );

  const [history, setHistory] = useState<SessionHistoryItem[]>(() =>
    loadJson<SessionHistoryItem[]>(HISTORY_STORAGE_KEY, [])
  );

  const result = useMemo(
    () =>
      compress(input, {
        mode,
        modelId,
        forceKind,
        targetBudget: targetBudget > 0 ? targetBudget : undefined,
        outputShaper,
        verbosityLevel,
        systemPrompt,
        enableVault: true,
      }),
    [input, mode, modelId, forceKind, targetBudget, outputShaper, verbosityLevel, systemPrompt]
  );

  // Sync vault entries to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vaultEntries.slice(0, 25)));
    } catch {
      // quota fallback
    }
  }, [vaultEntries]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 100)));
    } catch {
      // quota fallback
    }
  }, [history]);

  const upsertVaultEntry = () => {
    if (!result.vaultRef) return null;
    const entry: VaultEntry = {
      ...result.vaultRef,
      original: result.original,
      compressed: result.compressed,
      label: PRESET_SCENARIOS.find((p) => p.id === activePresetId)?.title ?? 'Custom payload',
    };
    setVaultEntries((prev) => {
      const rest = prev.filter((item) => item.refId !== entry.refId);
      return [entry, ...rest].slice(0, 25);
    });
    return entry.refId;
  };

  const handleSaveRun = () => {
    const refId = upsertVaultEntry();
    const label =
      PRESET_SCENARIOS.find((p) => p.id === activePresetId)?.title ?? 'Custom payload';
    const record: SessionHistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      label,
      contentKind: result.contentKind,
      engine: result.engine,
      mode: result.mode,
      tokensBefore: result.tokensBefore,
      tokensAfter: result.tokensAfter,
      tokensSaved: result.tokensSaved,
      compressionPct: result.compressionPct,
      latencyMs: result.latencyMs,
      savedUsdPer1k: result.estimatedSavedPer1kUsd,
      vaultRefId: refId,
    };
    setHistory((prev) => [record, ...prev].slice(0, 100));
  };

  const handleSelectPreset = (preset: PresetScenario) => {
    setActivePresetId(preset.id);
    setInput(preset.payload);
    setSystemPrompt(preset.systemPrompt);
    setForceKind('auto');
    if (preset.defaultMode) setMode(preset.defaultMode);
  };

  const handleOpenVault = (refId: string) => {
    const savedId = upsertVaultEntry() ?? refId;
    setSelectedVaultRef(savedId);
    setNav('vault');
  };

  const totalSessionSaved =
    history.reduce((s, r) => s + r.tokensSaved, 0) + (history.length === 0 ? result.tokensSaved : 0);

  const activeNavItem = NAV_ITEMS.find((n) => n.id === nav) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-transparent text-[var(--hs-text)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--hs-border)] bg-[var(--hs-bg-subtle)]/90 backdrop-blur-md lg:flex sticky top-0 h-screen">
        <div className="flex items-center gap-3 border-b border-[var(--hs-border)] px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
              <path
                d="M4 7h16M7 12h10M10 17h4"
                stroke="var(--hs-accent)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="19" cy="17" r="2" fill="var(--hs-cyan)" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-bold tracking-tight text-[var(--hs-text)]">
              Headspace
              <span className="rounded bg-[var(--hs-surface-elevated)] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[var(--hs-accent)]">
                v1.0
              </span>
            </div>
            <div className="truncate text-[11px] text-[var(--hs-text-dim)]">
              Context Compression Studio
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = nav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNav(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  active
                    ? 'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)] border border-[var(--hs-accent-border)]'
                    : 'border border-transparent text-[var(--hs-text-muted)] hover:bg-[var(--hs-surface-hover)] hover:text-[var(--hs-text)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold">{item.label}</div>
                  <div
                    className={`truncate text-[10px] ${
                      active ? 'text-[var(--hs-accent)]/80' : 'text-[var(--hs-text-dim)]'
                    }`}
                  >
                    {item.hint}
                  </div>
                </div>
                {item.id === 'vault' && vaultEntries.length > 0 && (
                  <span className="rounded-full bg-[var(--hs-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--hs-cyan)]">
                    {vaultEntries.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[var(--hs-border)] p-4">
          <div className="hs-panel flex flex-col gap-1.5 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
              Built & Maintained By
            </div>
            <div className="text-xs font-semibold text-[var(--hs-text)]">Gunjan Jain</div>
            <a
              href="https://github.com/Gunjannnn30/headspace"
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--hs-cyan)] hover:underline"
            >
              <Github className="h-3.5 w-3.5" /> github.com/Gunjannnn30
            </a>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-[var(--hs-border)] bg-[var(--hs-surface)] p-4">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-bold text-[var(--hs-text)]">Headspace</span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
                className="hs-btn-ghost p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = nav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold ${
                      active
                        ? 'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                        : 'text-[var(--hs-text-muted)] hover:bg-[var(--hs-surface-hover)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--hs-border)] bg-[var(--hs-bg)]/80 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="hs-btn-ghost p-2 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="truncate text-sm font-semibold text-[var(--hs-text)]">
              {activeNavItem.label}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-1.5 rounded-full border border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)] px-3 py-1 text-[11px] font-medium text-[var(--hs-accent)] sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--hs-accent)]" />
              <span className="font-mono tabular-nums">
                {totalSessionSaved.toLocaleString()} tok saved
              </span>
            </div>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle light or dark theme"
              className="hs-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <a
              href="https://github.com/Gunjannnn30/headspace"
              target="_blank"
              rel="noreferrer"
              className="hs-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
            >
              <Github className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {nav === 'studio' && (
            <StudioView
              input={input}
              onInputChange={(val) => {
                setInput(val);
                if (activePresetId !== 'custom') setActivePresetId('custom');
              }}
              systemPrompt={systemPrompt}
              mode={mode}
              onModeChange={setMode}
              modelId={modelId}
              onModelChange={setModelId}
              forceKind={forceKind}
              onForceKindChange={setForceKind}
              targetBudget={targetBudget}
              onTargetBudgetChange={setTargetBudget}
              outputShaper={outputShaper}
              onOutputShaperChange={setOutputShaper}
              verbosityLevel={verbosityLevel}
              onVerbosityLevelChange={setVerbosityLevel}
              activePresetId={activePresetId}
              onSelectPreset={handleSelectPreset}
              result={result}
              onSaveRun={handleSaveRun}
              onOpenVault={handleOpenVault}
            />
          )}

          {nav === 'vault' && (
            <VaultView
              entries={vaultEntries}
              selectedRefId={selectedVaultRef}
              onSelectRefId={setSelectedVaultRef}
              onDeleteEntry={(id) =>
                setVaultEntries((prev) => prev.filter((e) => e.refId !== id))
              }
              onClearAll={() => {
                setVaultEntries([]);
                setSelectedVaultRef(null);
              }}
            />
          )}

          {nav === 'cache' && (
            <CacheAlignerView modelId={modelId} onModelChange={setModelId} />
          )}

          {nav === 'benchmarks' && (
            <BenchmarksView modelId={modelId} onModelChange={setModelId} />
          )}

          {nav === 'architecture' && <ArchitectureView />}

          {nav === 'analytics' && (
            <AnalyticsView history={history} onClearHistory={() => setHistory([])} />
          )}

          {nav === 'docs' && <DocsView />}
        </main>

        <footer className="border-t border-[var(--hs-border)] px-6 py-4 text-center text-[11px] text-[var(--hs-text-dim)]">
          Headspace v1.0 · Independently designed &amp; authored by{' '}
          <a
            href="https://github.com/Gunjannnn30"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--hs-text-muted)] hover:text-[var(--hs-accent)] underline underline-offset-2"
          >
            Gunjan Jain
          </a>{' '}
          · MIT License · Zero-network browser engine + live Vercel Serverless API
        </footer>
      </div>
    </div>
  );
}
