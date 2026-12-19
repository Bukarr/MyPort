import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { JournalEntry, JournalTopic } from '../data/portfolioData';
import { copyTextToClipboard } from '../utils/clipboard';
import { buildJournalShareUrl } from '../utils/cmsValidation';
import { filterJournalEntries } from '../utils/portfolio';

const JOURNAL_TABS: { id: JournalTopic; label: string }[] = [
  { id: 'all', label: 'All Entries' },
  { id: 'education', label: 'Tech Education' },
  { id: 'software', label: 'Software Engineering' },
  { id: 'ai', label: 'AI & Machine Learning' },
  { id: 'cloud', label: 'Cloud Engineering' },
];

interface JournalSectionProps {
  entries: JournalEntry[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onReaderChange?: (isOpen: boolean) => void;
  onOpenStandalone?: (entry: JournalEntry) => void;
}

export function JournalSection({
  entries,
  isLoading,
  error,
  onRetry,
  onReaderChange,
  onOpenStandalone,
}: JournalSectionProps) {
  const [activeTopic, setActiveTopic] = useState<JournalTopic>('all');
  const [activeEntry, setActiveEntry] = useState<JournalEntry | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const visibleEntries = filterJournalEntries(entries, activeTopic);

  useEffect(() => {
    onReaderChange?.(activeEntry !== null);
  }, [activeEntry, onReaderChange]);

  useEffect(() => {
    if (!activeEntry) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveEntry(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeEntry]);

  const handleCopyLink = async (entry: JournalEntry) => {
    const shareUrl = buildJournalShareUrl(entry);
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedSlug(entry.slug);
      window.setTimeout(() => {
        setCopiedSlug((curr) => (curr === entry.slug ? null : curr));
      }, 2400);
    }
  };

  return (
    <section
      id="journal"
      aria-labelledby="journal-heading"
      className="border-b border-hairline bg-surface py-20 md:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <div
          data-reveal
          className="flex flex-col justify-between gap-6 border-b border-hairline pb-8 xl:flex-row xl:items-end"
        >
          <div className="max-w-xl">
            <p className="font-mono text-xs tracking-wide text-accent">
              Journal &amp; Insights
            </p>
            <h2
              id="journal-heading"
              className="mt-3 font-display text-[clamp(1.75rem,2.8vw,2.35rem)] font-semibold leading-[1.14] tracking-[-0.025em] text-ink"
            >
              Notes on software, technology education &amp; active learning.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Filter journal entries by topic"
            className="flex flex-wrap items-center gap-2 xl:shrink-0"
          >
            {JOURNAL_TABS.map((tab) => {
              const isSelected = activeTopic === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTopic(tab.id)}
                  className={`inline-flex min-h-[40px] items-center rounded-lg border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    isSelected
                      ? 'border-accent bg-elevated text-ink'
                      : 'border-hairline bg-canvas text-ink-muted hover:border-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {[0, 1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-56 animate-pulse rounded-xl border border-hairline bg-canvas"
                />
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-hairline bg-canvas px-6 py-14 text-center">
              <p className="text-sm text-ink-secondary">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-hairline bg-surface px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-accent cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : visibleEntries.length === 0 ? (
            <div
              data-testid="journal-empty-state"
              className="flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-canvas px-6 py-14 text-center"
            >
              <BookOpen className="h-7 w-7 text-accent" aria-hidden="true" />
              <p className="mt-4 font-display text-base font-semibold text-ink">
                {entries.length === 0
                  ? 'No journal articles published yet.'
                  : 'No articles in this topic yet.'}
              </p>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-ink-secondary">
                {entries.length === 0
                  ? 'Articles on software engineering, STEM teaching, AI & Machine Learning, and Cloud Engineering will appear here soon.'
                  : 'Select another topic tab to view available journal notes.'}
              </p>
            </div>
          ) : (
            <div
              data-reveal-group
              data-testid="journal-list"
              className="grid grid-cols-1 gap-6 lg:grid-cols-3"
            >
              {visibleEntries.map((entry) => (
                <motion.article
                  key={entry.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  data-reveal-item
                  className="group flex flex-col justify-between rounded-xl border border-hairline bg-canvas p-7 transition-colors duration-150 hover:border-accent/70"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 border-b border-hairline pb-4 font-mono text-xs text-ink-muted">
                      <span className="text-accent">{entry.topicLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.publishedLabel}</span>
                    </div>

                    <h3 className="mt-5 font-display text-lg font-semibold leading-snug tracking-[-0.015em] text-ink transition-colors duration-150 group-hover:text-accent">
                      {entry.title}
                    </h3>

                    <p className="mt-3 text-sm font-normal leading-[1.7] text-ink-secondary">
                      {entry.summary}
                    </p>
                  </div>

                  <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                    <button
                      type="button"
                      onClick={() => setActiveEntry(entry)}
                      className="group/btn inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-accent transition-colors duration-150 hover:text-ink cursor-pointer"
                    >
                      <span>Read note</span>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 transition-transform duration-150 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      aria-label={`Copy share link for ${entry.title}`}
                      onClick={() => void handleCopyLink(entry)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 font-mono text-[11px] text-ink-muted transition-colors duration-150 hover:text-accent cursor-pointer"
                    >
                      {copiedSlug === entry.slug ? (
                        <>
                          <Check className="h-3 w-3 text-accent" aria-hidden="true" />
                          <span className="text-accent">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Article Reader Modal */}
      <AnimatePresence>
        {activeEntry && (
          <motion.div
            key="journal-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="journal-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111A]/80 p-4 backdrop-blur-sm md:p-8"
            onClick={() => setActiveEntry(null)}
          >
            <motion.div
              key={activeEntry.slug}
              initial={{ opacity: 0, y: 14, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-hairline bg-surface text-ink"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-hairline bg-surface/95 px-6 py-4 backdrop-blur-sm">
                <p className="font-mono text-xs text-ink-muted">
                  <span className="text-accent">
                    {activeEntry.topicLabel}
                  </span>
                  {' · '}
                  <span>{activeEntry.publishedLabel}</span>
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="journal-modal-copy-link"
                    onClick={() => void handleCopyLink(activeEntry)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-hairline bg-elevated px-3 text-xs font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent cursor-pointer"
                  >
                    {copiedSlug === activeEntry.slug ? (
                      <>
                        <Check
                          className="h-3.5 w-3.5 text-accent"
                          aria-hidden="true"
                        />
                        <span>Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy Share Link</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveEntry(null)}
                    aria-label="Close journal article"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink transition-colors duration-150 hover:border-accent cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <article className="p-6 md:p-8">
                <h3
                  id="journal-modal-title"
                  className="font-display text-2xl font-semibold leading-tight tracking-[-0.02em] text-ink"
                >
                  {activeEntry.title}
                </h3>

                <div className="mt-6 space-y-4 border-t border-hairline pt-6 text-[15px] font-normal leading-[1.76] text-ink-secondary">
                  {activeEntry.paragraphs.map((paragraph, idx) => (
                    <p key={`${activeEntry.slug}-p-${idx}`}>{paragraph}</p>
                  ))}
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-hairline pt-6">
                  {onOpenStandalone && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = activeEntry;
                        setActiveEntry(null);
                        onOpenStandalone(target);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent cursor-pointer"
                    >
                      <span>Open full page</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}

                  {activeEntry.externalUrl && (
                    <a
                      href={activeEntry.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-accent bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-accent hover:text-accent-ink"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {activeEntry.externalLabel || 'Read external post'}
                      </span>
                    </a>
                  )}
                </div>
              </article>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
