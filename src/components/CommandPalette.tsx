import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CornerDownLeft,
  Database,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Workflow,
  Zap,
} from 'lucide-react';
import { PRESET_SCENARIOS } from '../engine';
import type { CompressionMode, PresetScenario } from '../engine';

export type NavId =
  | 'studio'
  | 'vault'
  | 'cache'
  | 'benchmarks'
  | 'architecture'
  | 'analytics'
  | 'docs';

interface PaletteAction {
  id: string;
  group: 'Navigation' | 'Presets' | 'Mode' | 'Appearance';
  label: string;
  hint: string;
  icon: typeof Sparkles;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onSelectPreset,
  onModeChange,
  onToggleTheme,
  theme,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (id: NavId) => void;
  onSelectPreset: (preset: PresetScenario) => void;
  onModeChange: (mode: CompressionMode) => void;
  onToggleTheme: () => void;
  theme: 'dark' | 'light';
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const actions = useMemo<PaletteAction[]>(() => {
    const navActions: PaletteAction[] = [
      { id: 'nav-studio', group: 'Navigation', label: 'Compression Studio (Shorten & compare)', hint: '1', icon: Sparkles, run: () => onNavigate('studio') },
      { id: 'nav-vault', group: 'Navigation', label: 'Vault (Originals — Local backups)', hint: '2', icon: Database, run: () => onNavigate('vault') },
      { id: 'nav-cache', group: 'Navigation', label: 'Cache Check (Keep prompt reuse)', hint: '3', icon: ShieldCheck, run: () => onNavigate('cache') },
      { id: 'nav-bench', group: 'Navigation', label: 'Benchmarks (Speed & size tests)', hint: '4', icon: BarChart3, run: () => onNavigate('benchmarks') },
      { id: 'nav-arch', group: 'Navigation', label: 'How It Works & API', hint: '5', icon: Workflow, run: () => onNavigate('architecture') },
      { id: 'nav-analytics', group: 'Navigation', label: 'Saved History (Local browser log)', hint: '6', icon: Activity, run: () => onNavigate('analytics') },
      { id: 'nav-docs', group: 'Navigation', label: 'Help & Glossary (Plain terms & FAQ)', hint: '7', icon: BookOpen, run: () => onNavigate('docs') },
    ];

    const presetActions: PaletteAction[] = PRESET_SCENARIOS.map((preset) => ({
      id: `preset-${preset.id}`,
      group: 'Presets',
      label: `Load: ${preset.title}`,
      hint: preset.badge,
      icon: Zap,
      run: () => {
        onSelectPreset(preset);
        onNavigate('studio');
      },
    }));

    const modeActions: PaletteAction[] = (['safe', 'balanced', 'aggressive'] as CompressionMode[]).map((m) => ({
      id: `mode-${m}`,
      group: 'Mode',
      label: `Switch mode to ${m}`,
      hint: 'Studio',
      icon: Sparkles,
      run: () => {
        onModeChange(m);
        onNavigate('studio');
      },
    }));

    const themeAction: PaletteAction = {
      id: 'toggle-theme',
      group: 'Appearance',
      label: theme === 'dark' ? 'Switch to Porcelain Light theme' : 'Switch to Obsidian Dark theme',
      hint: 'Theme',
      icon: theme === 'dark' ? Sun : Moon,
      run: onToggleTheme,
    };

    return [...navActions, ...presetActions, ...modeActions, themeAction];
  }, [onNavigate, onSelectPreset, onModeChange, onToggleTheme, theme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        a.hint.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setQuery('');
      setActiveIdx(0);
      if (!dialog.open) dialog.showModal();
      setTimeout(() => inputRef.current?.focus(), 20);
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const activeEl = listRef.current?.querySelector<HTMLButtonElement>(
      `[data-palette-idx="${activeIdx}"]`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx, open]);

  const execute = (action: PaletteAction | undefined) => {
    if (!action) return;
    action.run();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="hs-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-label="Command palette"
    >
      <div className="flex items-center gap-2.5 border-b border-[var(--hs-border)] px-4 py-3">
        <Search className="h-4 w-4 text-[var(--hs-text-dim)] shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIdx((i) => (i + 1) % Math.max(1, filtered.length));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIdx((i) => (i - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              execute(filtered[activeIdx]);
            }
          }}
          placeholder="Jump to view, load preset, switch mode, or toggle theme..."
          aria-controls="palette-listbox"
          aria-activedescendant={
            filtered[activeIdx] ? `palette-opt-${filtered[activeIdx].id}` : undefined
          }
          className="flex-1 bg-transparent text-sm text-[var(--hs-text)] placeholder:text-[var(--hs-text-dim)] focus:outline-none"
        />
        <span className="hs-kbd">ESC</span>
      </div>

      <div
        ref={listRef}
        id="palette-listbox"
        role="listbox"
        aria-label="Available actions"
        className="hs-scroller max-h-[360px] overflow-y-auto p-2"
      >
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[var(--hs-text-muted)]">
            No matching commands for “{query}”
          </div>
        ) : (
          filtered.map((action, idx) => {
            const Icon = action.icon;
            const selected = idx === activeIdx;
            return (
              <button
                key={action.id}
                id={`palette-opt-${action.id}`}
                data-palette-idx={idx}
                type="button"
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => execute(action)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${
                  selected
                    ? 'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)]'
                    : 'text-[var(--hs-text)] hover:bg-[var(--hs-surface-hover)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 opacity-85" />
                <span className="flex-1 font-medium">{action.label}</span>
                <span className="text-[10px] uppercase tracking-wider text-[var(--hs-text-dim)]">
                  {action.group}
                </span>
                <span className="hs-kbd">{action.hint}</span>
              </button>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-4 py-2 text-[11px] text-[var(--hs-text-dim)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="hs-kbd">↑</span>
            <span className="hs-kbd">↓</span> navigate
          </span>
          <span className="inline-flex items-center gap-1">
            <CornerDownLeft className="h-3 w-3" /> select
          </span>
        </div>
        <span>Headspace Quick Actions</span>
      </div>
    </dialog>
  );
}
