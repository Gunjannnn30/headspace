import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { computeFingerprint } from '../engine';
import type { VaultEntry } from '../engine';
import { Badge, CopyButton } from './UiPrimitives';

interface VaultViewProps {
  entries: VaultEntry[];
  selectedRefId: string | null;
  onSelectRefId: (id: string | null) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
}

export function VaultView({
  entries,
  selectedRefId,
  onSelectRefId,
  onDeleteEntry,
  onClearAll,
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
            contentPreview: active.original.slice(0, 260) + (active.original.length > 260 ? '…' : ''),
          },
        },
        null,
        2
      )
    : '';

  return (
    <div className="hs-fade-in flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge tone="cyan" className="mb-2">
            <Database className="h-3 w-3" /> Compress · Cache · Retrieve (CCR)
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
            Reversible Vault
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
            Every compressed payload is indexed locally under a deterministic content-addressed key.
            Nothing is permanently destroyed — models can retrieve exact originals on demand.
          </p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="hs-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[var(--hs-rose)]"
          >
            <Trash2 className="h-3.5 w-3.5" /> Purge Vault ({entries.length})
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--hs-text-dim)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by ref ID (hs_...), engine, content kind, or text inside original..."
          className="hs-input w-full py-2.5 pl-9 pr-4 text-sm"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="hs-card flex flex-col items-center justify-center gap-2 p-12 text-center">
          <Database className="h-10 w-10 text-[var(--hs-text-dim)] opacity-40" />
          <h2 className="text-sm font-semibold text-[var(--hs-text)]">No Vault snapshots found</h2>
          <p className="max-w-md text-xs text-[var(--hs-text-muted)]">
            Compress a payload in the Studio tab to automatically index its unmodified original and
            generate a deterministic <code className="font-mono">hs_...</code> reference ID.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Entry List */}
          <div className="flex flex-col gap-2 lg:col-span-4">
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
                    <span className="font-mono text-xs font-semibold text-[var(--hs-cyan)]">
                      {entry.refId}
                    </span>
                    <Badge tone="accent">−{savedPct}%</Badge>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--hs-text-muted)]">
                    <span className="capitalize">{entry.contentKind}</span>
                    <span>·</span>
                    <span>{entry.engine}</span>
                    <span>·</span>
                    <span className="tabular-nums">{entry.originalTokens.toLocaleString()} tok</span>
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
            <div className="hs-card flex flex-col gap-4 p-5 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--hs-border)] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono text-base font-bold text-[var(--hs-text)]">
                      {active.refId}
                    </h2>
                    <Badge tone={checksumOk ? 'accent' : 'rose'}>
                      <ShieldCheck className="h-3 w-3" />
                      {checksumOk ? 'Integrity Verified' : 'Checksum Mismatch'}
                    </Badge>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[var(--hs-text-dim)]">
                    Fingerprint: {active.checksum} · TTL: {active.ttlSeconds}s · {active.originalBytes.toLocaleString()} bytes original
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSimulatedCall((v) => !v)}
                    className="hs-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {simulatedCall ? 'Show Original' : 'Simulate Retrieve Tool'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(active.refId)}
                    className="hs-btn-ghost p-1.5 text-[var(--hs-rose)]"
                    title="Delete snapshot"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {simulatedCall ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--hs-accent)]">
                      <CheckCircle2 className="h-4 w-4" /> Simulated MCP Tool Round-Trip
                    </span>
                    <CopyButton value={retrievePayload} label="Copy JSON" />
                  </div>
                  <pre className="hs-scroller max-h-[380px] overflow-auto rounded-lg border border-[var(--hs-border)] bg-[var(--hs-code-bg)] p-4 font-mono text-[11.5px] leading-relaxed text-[var(--hs-text)]">
                    {retrievePayload}
                  </pre>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--hs-text-muted)]">
                      Restored Unmodified Original Payload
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
