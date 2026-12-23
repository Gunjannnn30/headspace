import React, { useState } from 'react';
import { Check, CheckCircle2, Copy } from 'lucide-react';

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'accent' | 'cyan' | 'amber' | 'rose';
  className?: string;
}) {
  const styles: Record<string, string> = {
    neutral:
      'bg-[var(--hs-surface-elevated)] text-[var(--hs-text-muted)] border-[var(--hs-border)]',
    accent:
      'bg-[var(--hs-accent-soft)] text-[var(--hs-accent)] border-[var(--hs-accent-border)]',
    cyan:
      'bg-[var(--hs-cyan-soft)] text-[var(--hs-cyan)] border-[color-mix(in_srgb,var(--hs-cyan)_30%,transparent)]',
    amber:
      'bg-[var(--hs-amber-soft)] text-[var(--hs-amber)] border-[color-mix(in_srgb,var(--hs-amber)_30%,transparent)]',
    rose:
      'bg-[var(--hs-rose-soft)] text-[var(--hs-rose)] border-[color-mix(in_srgb,var(--hs-rose)_32%,transparent)]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function CopyButton({
  value,
  label = 'Copy',
  className = '',
  onCopied,
}: {
  value: string;
  label?: string;
  className?: string;
  onCopied?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.();
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback ignored in restricted contexts
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`hs-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium whitespace-nowrap ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[var(--hs-accent)]" />
          <span className="text-[var(--hs-accent)]">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export function StatCard({
  label,
  value,
  sub,
  tone = 'neutral',
  icon,
  compact = false,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'accent' | 'cyan' | 'amber' | 'rose';
  icon?: React.ReactNode;
  compact?: boolean;
}) {
  const valueColors: Record<string, string> = {
    neutral: 'text-[var(--hs-text)]',
    accent: 'text-[var(--hs-accent)]',
    cyan: 'text-[var(--hs-cyan)]',
    amber: 'text-[var(--hs-amber)]',
    rose: 'text-[var(--hs-rose)]',
  };

  return (
    <div
      className={`hs-card-flat flex flex-col ${
        compact ? 'gap-0.5 px-3.5 py-2.5' : 'gap-1.5 px-4 py-3.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--hs-text-dim)]">
        <span className="truncate">{label}</span>
        {icon && <span className="shrink-0 opacity-80">{icon}</span>}
      </div>
      <div
        className={`${
          compact ? 'text-lg' : 'text-xl'
        } font-bold tracking-tight tabular-nums leading-tight ${valueColors[tone]}`}
      >
        {value}
      </div>
      {sub && <div className="truncate text-[11px] text-[var(--hs-text-muted)]">{sub}</div>}
    </div>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="hs-toast-in fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-[var(--hs-accent-border)] bg-[var(--hs-surface-elevated)] px-4 py-2.5 text-xs font-medium text-[var(--hs-text)] shadow-2xl backdrop-blur-md"
    >
      <CheckCircle2 className="h-4 w-4 text-[var(--hs-accent)] shrink-0" />
      <span>{message}</span>
    </div>
  );
}
