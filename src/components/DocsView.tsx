import { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, HelpCircle, Search } from 'lucide-react';
import { FAQ_ENTRIES, GLOSSARY_ENTRIES } from '../data/knowledge';
import { Badge } from './UiPrimitives';

export function DocsView() {
  const [search, setSearch] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const filteredGlossary = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return GLOSSARY_ENTRIES;
    return GLOSSARY_ENTRIES.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.definition.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
    );
  }, [search]);

  const filteredFaq = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return FAQ_ENTRIES;
    return FAQ_ENTRIES.filter(
      (f) =>
        f.q.toLowerCase().includes(q) ||
        f.a.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <div className="hs-fade-in flex flex-col gap-6">
      <div>
        <Badge tone="cyan" className="mb-2">
          <BookOpen className="h-3 w-3" /> Concepts, Terminology & Support
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
          Glossary & Frequently Asked Questions
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
          Plain-language definitions for every term in context compression, prompt caching, and
          reversible retrieval — plus direct answers to common engineering questions.
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--hs-text-dim)]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search terms (e.g., CCR, KV-cache, Jaccard, BPE) or FAQ questions..."
          className="hs-input w-full py-2.5 pl-9 pr-4 text-sm"
        />
      </div>

      {/* Glossary Section */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--hs-text)]">
            <BookOpen className="h-4 w-4 text-[var(--hs-accent)]" /> Terms & Definitions
          </h2>
          <Badge tone="neutral">{filteredGlossary.length} terms</Badge>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {filteredGlossary.map((entry) => (
            <article key={entry.term} className="hs-card-flat flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--hs-text)]">
                  {entry.term}
                  {entry.acronym && (
                    <span className="ml-1.5 font-mono text-xs text-[var(--hs-accent)]">
                      ({entry.acronym})
                    </span>
                  )}
                </h3>
                <Badge tone="neutral">{entry.category}</Badge>
              </div>
              <p className="text-xs leading-relaxed text-[var(--hs-text-muted)]">
                {entry.definition}
              </p>
              <div className="rounded-lg bg-[var(--hs-code-bg)] px-2.5 py-1.5 text-[11px] text-[var(--hs-text-dim)]">
                <strong className="text-[var(--hs-cyan)]">Example:</strong> {entry.example}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--hs-text)]">
            <HelpCircle className="h-4 w-4 text-[var(--hs-cyan)]" /> Frequently Asked Questions
          </h2>
          <Badge tone="neutral">{filteredFaq.length} questions</Badge>
        </div>

        <div className="flex flex-col gap-2.5">
          {filteredFaq.map((faq, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={faq.q} className="hs-card-flat overflow-hidden">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[var(--hs-surface-hover)]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--hs-text)]">{faq.q}</span>
                    <Badge tone="neutral">{faq.category}</Badge>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--hs-text-dim)] transition-transform ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expanded && (
                  <div className="border-t border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-4 py-3.5 text-xs leading-relaxed text-[var(--hs-text-muted)]">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
