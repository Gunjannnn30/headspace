import { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronDown, HelpCircle, Search } from 'lucide-react';
import { FAQ_ENTRIES, GLOSSARY_ENTRIES } from '../data/knowledge';
import { Badge } from './UiPrimitives';

export function DocsView({ onBackToShorten }: { onBackToShorten?: () => void }) {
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

  const nothingFound = filteredGlossary.length === 0 && filteredFaq.length === 0;

  return (
    <div className="hs-fade-in flex flex-col gap-6 min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge tone="cyan" className="mb-2">
            <BookOpen className="h-3 w-3" aria-hidden="true" /> Plain Terms &amp; Common Questions
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
            Help
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
            Quick overview of what each tab does, plain-English terms (token, prompt cache, API,
            backup), and straightforward answers about AI mode vs. local mode.
          </p>
        </div>
        {onBackToShorten && (
          <button
            type="button"
            onClick={onBackToShorten}
            className="hs-btn-ghost inline-flex shrink-0 items-center gap-1.5 self-start px-3 py-2 text-xs font-medium sm:self-auto"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to Shorten
          </button>
        )}
      </div>

      {/* Simple 4-tab map for newcomers */}
      <div className="hs-card-flat grid gap-2.5 p-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <div>
          <div className="font-semibold text-[var(--hs-accent)]">1. Shorten</div>
          <p className="mt-0.5 text-[var(--hs-text-muted)]">
            The main screen. Paste text, ask AI to tighten it or use local trimming, and copy.
          </p>
        </div>
        <div>
          <div className="font-semibold text-[var(--hs-text)]">2. Saved</div>
          <p className="mt-0.5 text-[var(--hs-text-muted)]">
            Past comparisons and full original backups kept privately in your browser.
          </p>
        </div>
        <div>
          <div className="font-semibold text-[var(--hs-text)]">3. Help</div>
          <p className="mt-0.5 text-[var(--hs-text-muted)]">
            You are here — plain definitions, privacy answers, and frequently asked questions.
          </p>
        </div>
        <div>
          <div className="font-semibold text-[var(--hs-text)]">4. Advanced tools</div>
          <p className="mt-0.5 text-[var(--hs-text-muted)]">
            Optional developer utilities: prompt caching check, local benchmarks, and API setup.
          </p>
        </div>
      </div>

      <div className="relative">
        <label htmlFor="docs-search" className="sr-only">
          Search glossary terms and FAQ questions
        </label>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--hs-text-dim)]"
          aria-hidden="true"
        />
        <input
          id="docs-search"
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search terms (e.g., token, context, cache, Vault, API) or FAQ questions..."
          className="hs-input w-full py-2.5 pl-9 pr-4 text-sm"
        />
      </div>

      {nothingFound ? (
        <div className="hs-card flex flex-col items-center justify-center gap-2 p-10 text-center">
          <Search className="h-8 w-8 text-[var(--hs-text-dim)] opacity-40" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[var(--hs-text)]">No matching docs</h2>
          <p className="text-xs text-[var(--hs-text-muted)]">
            No glossary terms or FAQ items matched “{search}”.
          </p>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="hs-btn-ghost mt-1 px-3 py-1.5 text-xs"
          >
            Reset search
          </button>
        </div>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--hs-text)]">
                <BookOpen className="h-4 w-4 text-[var(--hs-accent)]" aria-hidden="true" /> Terms &amp; Definitions
              </h2>
              <Badge tone="neutral">{filteredGlossary.length} terms</Badge>
            </div>

            {filteredGlossary.length === 0 ? (
              <p className="text-xs text-[var(--hs-text-muted)]">No matching glossary entries.</p>
            ) : (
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
            )}
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--hs-text)]">
                <HelpCircle className="h-4 w-4 text-[var(--hs-cyan)]" aria-hidden="true" /> Frequently Asked Questions
              </h2>
              <Badge tone="neutral">{filteredFaq.length} questions</Badge>
            </div>

            {filteredFaq.length === 0 ? (
              <p className="text-xs text-[var(--hs-text-muted)]">No matching FAQ items.</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {filteredFaq.map((faq, idx) => {
                  const expanded = openFaq === idx;
                  const panelId = `faq-panel-${idx}`;
                  return (
                    <div key={faq.q} className="hs-card-flat overflow-hidden">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={panelId}
                        onClick={() => setOpenFaq(expanded ? null : idx)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[var(--hs-surface-hover)]"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="text-sm font-semibold text-[var(--hs-text)]">{faq.q}</span>
                          <Badge tone="neutral">{faq.category}</Badge>
                        </div>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[var(--hs-text-dim)] motion-safe:transition-transform ${
                            expanded ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      {expanded && (
                        <div
                          id={panelId}
                          role="region"
                          className="border-t border-[var(--hs-border)] bg-[var(--hs-surface-elevated)] px-4 py-3.5 text-xs leading-relaxed text-[var(--hs-text-muted)]"
                        >
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
