import { ArrowLeft, Database, History } from 'lucide-react';
import type { SessionHistoryItem, VaultEntry } from '../engine';
import { AnalyticsView } from './AnalyticsView';
import { VaultView } from './VaultView';
import { Badge } from './UiPrimitives';

export type SavedTab = 'history' | 'originals';

interface SavedViewProps {
  activeTab: SavedTab;
  onTabChange: (tab: SavedTab) => void;
  history: SessionHistoryItem[];
  onClearHistory: () => void;
  historyStorageWarning: string | null;
  vaultEntries: VaultEntry[];
  selectedRefId: string | null;
  onSelectRefId: (id: string | null) => void;
  onDeleteEntry: (id: string) => void;
  onClearAllVault: () => void;
  vaultStorageBytes: number;
  vaultStorageWarning: string | null;
  theme: 'dark' | 'light';
  onLoadOriginal: (text: string, label?: string) => void;
  onBackToShorten: () => void;
}

export function SavedView({
  activeTab,
  onTabChange,
  history,
  onClearHistory,
  historyStorageWarning,
  vaultEntries,
  selectedRefId,
  onSelectRefId,
  onDeleteEntry,
  onClearAllVault,
  vaultStorageBytes,
  vaultStorageWarning,
  theme,
  onLoadOriginal,
  onBackToShorten,
}: SavedViewProps) {
  return (
    <div className="hs-fade-in flex flex-col gap-4 min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Badge tone="cyan" className="mb-2">
            Private to this browser
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
            Saved
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
            Review past comparisons you saved and restore full original backups anytime — nothing
            here leaves your device.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToShorten}
          className="hs-btn-ghost inline-flex shrink-0 items-center gap-1.5 self-start px-3 py-2 text-xs font-medium sm:self-auto"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to Shorten
        </button>
      </div>

      {/* Unified Sub-navigation */}
      <div
        role="tablist"
        aria-label="Saved items"
        className="inline-flex w-fit flex-wrap items-center gap-1 rounded-xl border border-[var(--hs-border)] bg-[var(--hs-surface)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          onClick={() => onTabChange('history')}
          className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'history'
              ? 'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)] border border-[var(--hs-accent-border)]'
              : 'border border-transparent text-[var(--hs-text-muted)] hover:text-[var(--hs-text)]'
          }`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          Past runs ({history.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'originals'}
          onClick={() => onTabChange('originals')}
          className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'originals'
              ? 'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)] border border-[var(--hs-accent-border)]'
              : 'border border-transparent text-[var(--hs-text-muted)] hover:text-[var(--hs-text)]'
          }`}
        >
          <Database className="h-3.5 w-3.5" aria-hidden="true" />
          Original backups ({vaultEntries.length})
        </button>
      </div>

      {activeTab === 'history' ? (
        <AnalyticsView
          embedded
          history={history}
          onClearHistory={onClearHistory}
          theme={theme}
          storageWarning={historyStorageWarning}
          onBackToShorten={onBackToShorten}
        />
      ) : (
        <VaultView
          embedded
          entries={vaultEntries}
          selectedRefId={selectedRefId}
          onSelectRefId={onSelectRefId}
          onDeleteEntry={onDeleteEntry}
          onClearAll={onClearAllVault}
          storageBytes={vaultStorageBytes}
          storageWarning={vaultStorageWarning}
          onLoadOriginal={onLoadOriginal}
          onBackToShorten={onBackToShorten}
        />
      )}
    </div>
  );
}
