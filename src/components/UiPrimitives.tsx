import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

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
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback ignored in restricted contexts
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`hs-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium ${className}`}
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
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'accent' | 'cyan' | 'amber' | 'rose';
  icon?: React.ReactNode;
}) {
  const valueColors: Record<string, string> = {
    neutral: 'text-[var(--hs-text)]',
    accent: 'text-[var(--hs-accent)]',
    cyan: 'text-[var(--hs-cyan)]',
    amber: 'text-[var(--hs-amber)]',
    rose: 'text-[var(--hs-rose)]',
  };

  return (
    <div className="hs-card-flat flex flex-col gap-1.5 px-4 py-3.5">
      <div className="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--hs-text-dim)]">
        <span>{label}</span>
        {icon && <span className="opacity-75">{icon}</span>}
      </div>
      <div className={`text-xl font-bold tracking-tight tabular-nums ${valueColors[tone]}`}>
        {value}
      </div>
      {sub && <div className="text-[11px] text-[var(--hs-text-muted)] truncate">{sub}</div>}
    </div>
  );
}
