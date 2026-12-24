import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FolderClock,
  Github,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  Sun,
  Wrench,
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
import { PROMPT_STARTERS } from './data/promptStarters';
import type { PromptStarter } from './data/promptStarters';
import { useApiHealth } from './hooks/useApiHealth';
import { saveListWithQuota } from './utils/storage';
import { StudioView } from './components/StudioView';
import { SavedView } from './components/SavedView';
import type { SavedTab } from './components/SavedView';
import { AdvancedToolsView } from './components/AdvancedToolsView';
import type { AdvancedToolTab } from './components/AdvancedToolsView';
import { DocsView } from './components/DocsView';
import { CommandPalette } from './components/CommandPalette';
import type { NavId } from './components/CommandPalette';
import { Toast } from './components/UiPrimitives';

const VAULT_STORAGE_KEY = 'headspace.vault.v1';
const HISTORY_STORAGE_KEY = 'headspace.history.v1';
const THEME_STORAGE_KEY = 'headspace.theme.v1';
const SIDEBAR_STORAGE_KEY = 'headspace.sidebar.collapsed.v1';
const APP_VERSION = 'v1.1.0';

const NAV_ITEMS: Array<{
  id: NavId;
  label: string;
  icon: typeof Sparkles;
  hint: string;
  key: string;
}> = [
  { id: 'shorten', label: 'Shorten', icon: Sparkles, hint: 'Main prompt tool', key: '1' },
  { id: 'saved', label: 'Saved', icon: FolderClock, hint: 'Runs & backups', key: '2' },
  { id: 'help', label: 'Help', icon: BookOpen, hint: 'Guide & FAQ', key: '3' },
  { id: 'advanced', label: 'Advanced tools', icon: Wrench, hint: 'Optional dev tools', key: '4' },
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
  const defaultStarter = PROMPT_STARTERS[0];
  const defaultPreset = PRESET_SCENARIOS[0];
  const apiHealth = useApiHealth();
  const [nav, setNav] = useState<NavId>('shorten');
  const [savedTab, setSavedTab] = useState<SavedTab>('history');
  const [advancedTool, setAdvancedTool] = useState<AdvancedToolTab>('cache');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMsg(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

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

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  // Global keyboard shortcuts: Cmd/Ctrl+K palette, Esc drawer close, 1-7 view jump
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || paletteOpen) return;
      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        const hit = NAV_ITEMS.find((n) => n.key === e.key);
        if (hit) setNav(hit.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen, mobileMenuOpen]);

  const [activePresetId, setActivePresetId] = useState(defaultStarter.id);
  const [input, setInput] = useState(defaultStarter.text);
  const [goals, setGoals] = useState(defaultStarter.goals);
  const [systemPrompt, setSystemPrompt] = useState(defaultPreset.systemPrompt);
  const [mode, setMode] = useState<CompressionMode>('balanced');
  const [modelId, setModelId] = useState('claude-sonnet-4');
  const [forceKind, setForceKind] = useState<ContentKind | 'auto'>('auto');
  const [targetBudget, setTargetBudget] = useState(0);
  const [outputShaper, setOutputShaper] = useState(false);
  const [verbosityLevel, setVerbosityLevel] = useState<1 | 2 | 3>(2);

  const [vaultEntries, setVaultEntries] = useState<VaultEntry[]>(() => {
    const stored = loadJson<VaultEntry[]>(VAULT_STORAGE_KEY, []);
    if (stored.length > 0) return stored;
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
  const [vaultStorageStatus, setVaultStorageStatus] = useState<{
    bytesUsed: number;
    warning: string | null;
  }>({ bytesUsed: 0, warning: null });
  const [historyStorageWarning, setHistoryStorageWarning] = useState<string | null>(null);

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

  useEffect(() => {
    const res = saveListWithQuota(VAULT_STORAGE_KEY, vaultEntries, 25);
    setVaultStorageStatus({ bytesUsed: res.bytesUsed, warning: res.error });
    if (res.evictedCount > 0 || !res.ok) {
      showToast(res.error ?? 'Vault storage warning');
    }
  }, [vaultEntries, showToast]);

  useEffect(() => {
    const res = saveListWithQuota(HISTORY_STORAGE_KEY, history, 100);
    setHistoryStorageWarning(res.error);
    if (res.evictedCount > 0 || !res.ok) {
      showToast(res.error ?? 'Analytics storage warning');
    }
  }, [history, showToast]);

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

  const handleSaveRun = (override?: {
    label: string;
    tokensBefore: number;
    tokensAfter: number;
    tokensSaved: number;
    compressionPct: number;
    latencyMs: number;
    engine: `LLM:${string}`;
  }) => {
    const refId = upsertVaultEntry();
    const defaultLabel =
      PROMPT_STARTERS.find((s) => s.id === activePresetId)?.label ??
      PRESET_SCENARIOS.find((p) => p.id === activePresetId)?.title ??
      'Custom text';
    const record: SessionHistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      label: override?.label ?? defaultLabel,
      contentKind: result.contentKind,
      engine: override?.engine ?? result.engine,
      mode: result.mode,
      tokensBefore: override?.tokensBefore ?? result.tokensBefore,
      tokensAfter: override?.tokensAfter ?? result.tokensAfter,
      tokensSaved: override?.tokensSaved ?? result.tokensSaved,
      compressionPct: override?.compressionPct ?? result.compressionPct,
      latencyMs: override?.latencyMs ?? result.latencyMs,
      savedUsdPer1k: result.estimatedSavedPer1kUsd,
      vaultRefId: refId,
    };
    setHistory((prev) => [record, ...prev].slice(0, 100));
  };

  const handleSelectStarter = useCallback((starter: PromptStarter) => {
    setActivePresetId(starter.id);
    setInput(starter.text);
    setGoals(starter.goals);
    setForceKind('auto');
  }, []);

  const handleSelectPreset = useCallback((preset: PresetScenario) => {
    setActivePresetId(preset.id);
    setInput(preset.payload);
    setGoals('');
    setSystemPrompt(preset.systemPrompt);
    setForceKind('auto');
    if (preset.defaultMode) setMode(preset.defaultMode);
  }, []);

  const handleOpenVault = (refId: string) => {
    const savedId = upsertVaultEntry() ?? refId;
    setSelectedVaultRef(savedId);
    setSavedTab('originals');
    setNav('saved');
  };

  const handleLoadOriginal = (text: string, label?: string) => {
    setActivePresetId('custom');
    setInput(text);
    setGoals('');
    setForceKind('auto');
    setNav('shorten');
    showToast(`Loaded "${label ?? 'saved original'}" into Shorten`);
  };

  const handleNavigate = useCallback((id: NavId, sub?: string) => {
    if (id === 'saved' && (sub === 'history' || sub === 'originals')) {
      setSavedTab(sub);
    }
    if (id === 'advanced' && (sub === 'cache' || sub === 'benchmarks' || sub === 'api')) {
      setAdvancedTool(sub);
    }
    setNav(id);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      showToast(`Switched to ${next === 'dark' ? 'Obsidian Dark' : 'Porcelain Light'} theme`);
      return next;
    });
  }, [showToast]);

  const totalSessionSaved =
    history.reduce((s, r) => s + r.tokensSaved, 0) + (history.length === 0 ? result.tokensSaved : 0);

  const activeNavItem = NAV_ITEMS.find((n) => n.id === nav) ?? NAV_ITEMS[0];

  const apiPillClasses =
    apiHealth.status === 'online' && apiHealth.llm?.configured
      ? 'border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
      : apiHealth.status === 'online'
        ? 'border-[color-mix(in_srgb,var(--hs-amber)_35%,transparent)] bg-[var(--hs-amber-soft)] text-[var(--hs-amber)]'
        : apiHealth.status === 'checking'
          ? 'border-[color-mix(in_srgb,var(--hs-cyan)_30%,transparent)] bg-[var(--hs-cyan-soft)] text-[var(--hs-cyan)]'
          : 'border-[color-mix(in_srgb,var(--hs-rose)_35%,transparent)] bg-[var(--hs-rose-soft)] text-[var(--hs-rose)]';

  const apiDotClass =
    apiHealth.status === 'online' && apiHealth.llm?.configured
      ? 'bg-[var(--hs-accent)]'
      : apiHealth.status === 'online'
        ? 'bg-[var(--hs-amber)]'
        : apiHealth.status === 'checking'
          ? 'bg-[var(--hs-cyan)]'
          : 'bg-[var(--hs-rose)]';

  const apiStatusText =
    apiHealth.status === 'online' && apiHealth.llm?.configured
      ? `AI ready · ${apiHealth.llm.provider}`
      : apiHealth.status === 'online'
        ? 'AI key not set'
        : apiHealth.status === 'checking'
          ? 'Checking server…'
          : 'Server offline';

  return (
    <div className="min-h-screen flex min-w-0 overflow-x-clip bg-transparent text-[var(--hs-text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--hs-accent)] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--hs-accent-ink)]"
      >
        Skip to main content
      </a>

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[var(--hs-border)] bg-[var(--hs-bg-subtle)]/90 backdrop-blur-md motion-safe:transition-[width] motion-safe:duration-200 lg:flex sticky top-0 h-screen ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        <div
          className={`flex items-center border-b border-[var(--hs-border)] py-3.5 ${
            sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-4'
          }`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
              <path
                d="M4 7h16M7 12h10M10 17h4"
                stroke="var(--hs-accent)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="19" cy="17" r="2" fill="var(--hs-cyan)" />
            </svg>
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-sm font-bold tracking-tight text-[var(--hs-text)]">
                Headspace
                <span className="rounded bg-[var(--hs-surface-elevated)] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[var(--hs-accent)]">
                  {APP_VERSION}
                </span>
              </div>
              <div className="truncate text-[10.5px] text-[var(--hs-text-dim)]">
                Prompt Shortener
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 p-2.5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = nav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                title={sidebarCollapsed ? `${item.label} (${item.key})` : undefined}
                onClick={() => setNav(item.id)}
                className={`relative flex w-full items-center rounded-xl transition-colors ${
                  sidebarCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2'
                } ${
                  active
                    ? 'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)] border border-[var(--hs-accent-border)]'
                    : 'border border-transparent text-[var(--hs-text-muted)] hover:bg-[var(--hs-surface-hover)] hover:text-[var(--hs-text)]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-[var(--hs-accent)]"
                  />
                )}
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && (
                  <>
                    <div className="min-w-0 flex-1 text-left">
                      <div className="truncate text-xs font-semibold">{item.label}</div>
                      <div
                        className={`truncate text-[10px] ${
                          active ? 'text-[var(--hs-accent)]/80' : 'text-[var(--hs-text-dim)]'
                        }`}
                      >
                        {item.hint}
                      </div>
                    </div>
                    {item.id === 'saved' && history.length + vaultEntries.length > 0 ? (
                      <span className="rounded-full bg-[var(--hs-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--hs-cyan)]">
                        {history.length + vaultEntries.length}
                      </span>
                    ) : (
                      <span className="hs-kbd opacity-75">{item.key}</span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col gap-2 border-t border-[var(--hs-border)] p-2.5">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`hs-btn-ghost flex items-center text-xs ${
              sidebarCollapsed ? 'justify-center p-2' : 'justify-between px-3 py-2'
            }`}
          >
            {!sidebarCollapsed && <span className="text-[11px]">Collapse rail</span>}
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {!sidebarCollapsed && (
            <div className="hs-panel flex flex-col gap-1 p-3">
              <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
                Created By
              </div>
              <div className="text-xs font-semibold text-[var(--hs-text)]">Gunjan Jain</div>
              <a
                href="https://github.com/Gunjannnn30/headspace"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--hs-cyan)] hover:underline"
              >
                <Github className="h-3.5 w-3.5" aria-hidden="true" /> Gunjannnn30/headspace
              </a>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-[var(--hs-border)] bg-[var(--hs-surface)] p-4">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-bold text-[var(--hs-text)]">Headspace {APP_VERSION}</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="hs-btn-ghost p-1.5"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex flex-col gap-1.5" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = nav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      setNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left ${
                      active
                        ? 'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)] border border-[var(--hs-accent-border)]'
                        : 'border border-transparent text-[var(--hs-text-muted)] hover:bg-[var(--hs-surface-hover)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold">{item.label}</div>
                      <div className={`text-[10.5px] ${active ? 'text-[var(--hs-accent)]/80' : 'text-[var(--hs-text-dim)]'}`}>
                        {item.hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[var(--hs-border)] bg-[var(--hs-bg)]/85 px-3.5 py-2.5 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="hs-btn-ghost p-1.5 lg:hidden shrink-0"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="truncate text-sm font-semibold text-[var(--hs-text)]">
              {activeNavItem.label}
            </span>

            {/* Clearly separated Local Engine vs Remote API Health */}
            <span
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)] px-2.5 py-0.5 text-[10.5px] font-medium text-[var(--hs-accent)] whitespace-nowrap"
              title="Runs directly in your browser. Does not send your text anywhere or call an AI model."
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--hs-accent)]" aria-hidden="true" />
              Browser ready
            </span>

            <button
              type="button"
              onClick={apiHealth.recheck}
              title={`Optional remote API (/api/health) status: ${apiHealth.status}${apiHealth.error ? ` (${apiHealth.error})` : ''}. Used only by the status check and API Tester. Click to recheck.`}
              aria-label={`Optional remote API status: ${apiStatusText}. Click to recheck.`}
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap transition-opacity hover:opacity-85 ${apiPillClasses}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${apiDotClass}`} aria-hidden="true" />
              {apiStatusText}
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hs-btn-ghost inline-flex items-center gap-2 px-2.5 py-1.5 text-xs"
              aria-label="Open command palette"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline text-[var(--hs-text-dim)]">Quick actions…</span>
              <span className="hs-kbd hidden sm:inline-flex">⌘K</span>
            </button>

            <div className="hidden items-center gap-1.5 rounded-full border border-[var(--hs-border)] bg-[var(--hs-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--hs-accent)] xl:inline-flex">
              <span className="font-mono tabular-nums">
                {totalSessionSaved.toLocaleString()} tok est. saved
              </span>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="hs-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <a
              href="https://github.com/Gunjannnn30/headspace"
              target="_blank"
              rel="noreferrer"
              aria-label="Open GitHub repository"
              className="hs-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
            >
              <Github className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1520px] min-w-0 flex-1 px-3.5 py-4 sm:px-6 focus:outline-none"
        >
          {nav === 'shorten' && (
            <StudioView
              input={input}
              onInputChange={(val) => {
                setInput(val);
                if (activePresetId !== 'custom') setActivePresetId('custom');
              }}
              goals={goals}
              onGoalsChange={setGoals}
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
              onSelectStarter={handleSelectStarter}
              result={result}
              apiHealth={apiHealth}
              onSaveRun={handleSaveRun}
              onOpenVault={handleOpenVault}
              onOpenCacheAligner={() => {
                setAdvancedTool('cache');
                setNav('advanced');
              }}
              onOpenSetupGuide={() => {
                setAdvancedTool('api');
                setNav('advanced');
              }}
              onToast={showToast}
            />
          )}

          {nav === 'saved' && (
            <SavedView
              activeTab={savedTab}
              onTabChange={setSavedTab}
              history={history}
              historyStorageWarning={historyStorageWarning}
              onClearHistory={() => {
                setHistory([]);
                showToast('Cleared saved history on this device');
              }}
              vaultEntries={vaultEntries}
              selectedRefId={selectedVaultRef}
              onSelectRefId={setSelectedVaultRef}
              vaultStorageBytes={vaultStorageStatus.bytesUsed}
              vaultStorageWarning={vaultStorageStatus.warning}
              onDeleteEntry={(id) => {
                setVaultEntries((prev) => prev.filter((e) => e.refId !== id));
                showToast(`Removed backup ${id}`);
              }}
              onClearAllVault={() => {
                setVaultEntries([]);
                setSelectedVaultRef(null);
                showToast('Cleared original backups from this browser');
              }}
              theme={theme}
              onLoadOriginal={handleLoadOriginal}
              onBackToShorten={() => setNav('shorten')}
            />
          )}

          {nav === 'help' && <DocsView onBackToShorten={() => setNav('shorten')} />}

          {nav === 'advanced' && (
            <AdvancedToolsView
              activeTool={advancedTool}
              onToolChange={setAdvancedTool}
              modelId={modelId}
              onModelChange={setModelId}
              theme={theme}
              apiHealth={apiHealth}
              onBackToShorten={() => setNav('shorten')}
            />
          )}
        </main>

        <footer className="border-t border-[var(--hs-border)] px-4 py-3.5 text-center text-[11px] text-[var(--hs-text-dim)]">
          Headspace {APP_VERSION} · Created by{' '}
          <a
            href="https://github.com/Gunjannnn30"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--hs-text-muted)] hover:text-[var(--hs-accent)] underline underline-offset-2"
          >
            Gunjan Jain
          </a>{' '}
          · MIT License · AI mode sends text only when you click Shorten with AI · Press <span className="hs-kbd mx-0.5">⌘K</span> for shortcuts
        </footer>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={handleNavigate}
        onSelectPreset={handleSelectPreset}
        onModeChange={setMode}
        onToggleTheme={toggleTheme}
        theme={theme}
      />

      <Toast message={toastMsg} />
    </div>
  );
}
