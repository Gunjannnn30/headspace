import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { computeFingerprint } from '../engine';
import type { VaultEntry } from '../engine';
import { formatBytes } from '../utils/storage';
import { Badge, ConfirmDeleteButton, CopyButton } from './UiPrimitives';

interface VaultViewProps {
  embedded?: boolean;
  entries: VaultEntry[];
  selectedRefId: string | null;
  onSelectRefId: (id: string | null) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  storageBytes: number;
  storageWarning: string | null;
  onLoadOriginal?: (text: string, label?: string) => void;
  onBackToShorten?: () => void;
}

export function VaultView({
  embedded = false,
  entries,
  selectedRefId,
  onSelectRefId,
  onDeleteEntry,
  onClearAll,
  storageBytes,
  storageWarning,
  onLoadOriginal,
  onBackToShorten,
}: VaultViewProps) {
  const [query, setQuery] = useState('');
  const [simulatedCall, setSimulatedCall] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.refId.toLowerCase().includes(q) ||
        e.contentKind.toLowerCase().includes(q) ||
        e.engine.toLowerCase().includes(q) ||
        (e.label ?? '').toLowerCase().includes(q) ||
        e.original.toLowerCase().includes(q)
    );
  }, [entries, query]);

  const active =
    filtered.find((e) => e.refId === selectedRefId) ?? filtered[0] ?? null;

  const checksumOk = active
    ? computeFingerprint(active.original) === active.checksum
    : false;

  const retrievePayload = active
    ? JSON.stringify(
        {
          tool: 'headspace_retrieve',
          arguments: { refId: active.refId },
          result: {
            verified: checksumOk,
            checksum: active.checksum,
            originalBytes: active.originalBytes,
            originalTokens: active.originalTokens,
            contentPreview:
              active.original.slice(0, 260) + (active.original.length > 260 ? '…' : ''),
          },
        },
        null,
        2
      )
    : '';

  return (
    <div className="hs-fade-in flex flex-col gap-4 min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {!embedded && (
            <>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge tone="cyan">
                  <Database className="h-3 w-3" aria-hidden="true" /> Local Text Backups
                </Badge>
                <Badge tone="neutral">{formatBytes(storageBytes)} in browser storage</Badge>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
                Saved Originals (Local Backups)
              </h1>
            </>
          )}
          <p className="mt-1 max-w-2xl text-xs text-[var(--hs-text-muted)]">
            Full original texts saved in this browser ({formatBytes(storageBytes)}, max 25 items,
            never uploaded). Pick one to copy or reload into <strong>Shorten</strong>.
          </p>
        </div>

        {entries.length > 0 && (
          <ConfirmDeleteButton
            label={`Purge Vault (${entries.length})`}
            confirmLabel="Click again to purge"
            onConfirm={onClearAll}
            className="shrink-0 px-3 py-2"
          />
        )}
      </div>

      {storageWarning && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--hs-amber)_35%,transparent)] bg-[var(--hs-amber-soft)] px-3.5 py-2 text-xs text-[var(--hs-amber)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{storageWarning}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <label htmlFor="vault-search" className="sr-only">
          Search local vault snapshots
        </label>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--hs-text-dim)]"
          aria-hidden="true"
        />
        <input
          id="vault-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by ref ID (hs_...), label, engine, content kind, or payload text..."
          className="hs-input w-full py-2.5 pl-9 pr-4 text-sm"
        />
      </div>

      {entries.length === 0 ? (
        <div className="hs-card flex flex-col items-center justify-center gap-2 p-10 text-center">
          <Database className="h-10 w-10 text-[var(--hs-text-dim)] opacity-40" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[var(--hs-text)]">Your local Vault is empty</h2>
          <p className="max-w-md text-xs text-[var(--hs-text-muted)]">
            Open <strong>Shorten</strong> and click <strong>Save Copy</strong> to keep a
            private backup of your original text here.
          </p>
          {onBackToShorten && (
            <button
              type="button"
              onClick={onBackToShorten}
              className="hs-btn-primary mt-2 px-3.5 py-2 text-xs font-semibold"
            >
              Go to Shorten
            </button>
          )}
        </div>
      ) : filtered.length === 0 ? (
        <div className="hs-card flex flex-col items-center justify-center gap-2 p-10 text-center">
          <Search className="h-8 w-8 text-[var(--hs-text-dim)] opacity-40" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[var(--hs-text)]">No matching snapshots</h2>
          <p className="text-xs text-[var(--hs-text-muted)]">
            No vault entries matched “{query}”.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="hs-btn-ghost mt-1 px-3 py-1.5 text-xs"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12 min-w-0">
          {/* Entry List */}
          <div className="flex flex-col gap-2 lg:col-span-4 min-w-0" role="list" aria-label="Vault snapshots">
            {filtered.map((entry) => {
              const isSelected = active?.refId === entry.refId;
              const savedPct =
                entry.originalBytes > 0
                  ? Math.round((1 - entry.compressedBytes / entry.originalBytes) * 100)
                  : 0;
              return (
                <button
                  key={entry.refId}
                  type="button"
                  role="listitem"
                  aria-pressed={isSelected}
                  onClick={() => {
                    onSelectRefId(entry.refId);
                    setSimulatedCall(false);
                  }}
                  className={`flex flex-col gap-1.5 rounded-xl border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-[var(--hs-cyan)] bg-[var(--hs-cyan-soft)]'
                      : 'border-[var(--hs-border)] bg-[var(--hs-surface)] hover:bg-[var(--hs-surface-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--hs-cyan)] truncate">
                      {entry.refId}
                    </span>
                    <Badge tone="accent">−{savedPct}% bytes</Badge>
                  </div>
                  {entry.label && (
                    <div className="text-xs font-medium text-[var(--hs-text)] truncate">
                      {entry.label}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--hs-text-muted)]">
                    <span className="capitalize">{entry.contentKind}</span>
                    <span>·</span>
                    <span>{entry.engine}</span>
                    <span>·</span>
                    <span className="tabular-nums">{entry.originalTokens.toLocaleString()} tok (est.)</span>
                  </div>
                  <div className="text-[10px] text-[var(--hs-text-dim)]">
                    {new Date(entry.createdAt).toLocaleString()}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail Inspector */}
          {active && (
            <div className="hs-card flex min-w-0 flex-col gap-4 p-4 sm:p-5 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--hs-border)] pb-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono text-base font-bold text-[var(--hs-text)]">
                      {active.refId}
                    </h2>
                    <Badge tone={checksumOk ? 'accent' : 'rose'}>
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      {checksumOk ? 'Integrity Verified' : 'Checksum Mismatch'}
                    </Badge>
                    <Badge
                      tone={
                        Date.now() - Date.parse(active.createdAt) > active.ttlSeconds * 1000
                          ? 'amber'
                          : 'neutral'
                      }
                    >
                      {Date.now() - Date.parse(active.createdAt) > active.ttlSeconds * 1000
                        ? 'TTL Expired'
                        : 'TTL Active'}
                    </Badge>
                  </div>
                  <p className="mt-1 break-all font-mono text-[11px] text-[var(--hs-text-dim)]">
                    Fingerprint: {active.checksum} · TTL metadata: {active.ttlSeconds}s ·{' '}
                    {active.originalBytes.toLocaleString()} UTF-8 bytes
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onLoadOriginal && (
                    <button
                      type="button"
                      onClick={() => onLoadOriginal(active.original, active.label)}
                      className="hs-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
                    >
                      Load into Shorten
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSimulatedCall((v) => !v)}
                    className="hs-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    {simulatedCall ? 'Show Original' : 'Preview Lookup Response'}
                  </button>
                  <ConfirmDeleteButton
                    confirmLabel="Delete?"
                    ariaLabel={`Delete snapshot ${active.refId}`}
                    onConfirm={() => onDeleteEntry(active.refId)}
                  />
                </div>
              </div>

              {simulatedCall ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--hs-accent)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Simulated MCP Tool Round-Trip (local preview)
                    </span>
                    <CopyButton value={retrievePayload} label="Copy JSON" />
                  </div>
                  <pre className="hs-scroller max-h-[380px] overflow-auto rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-4 font-mono text-[11.5px] leading-relaxed text-[var(--hs-text)]">
                    {retrievePayload}
                  </pre>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[var(--hs-text-muted)]">
                      Restored Full Original Text
                    </span>
                    <CopyButton value={active.original} label="Copy Original" />
                  </div>
                  <pre className="hs-scroller max-h-[380px] overflow-auto rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-4 font-mono text-[11.5px] leading-relaxed text-[var(--hs-text)] whitespace-pre-wrap break-words">
                    {active.original}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
