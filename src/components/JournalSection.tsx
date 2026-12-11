import { ArrowUpRight, ExternalLink, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  JOURNAL_ENTRIES,
  type JournalEntry,
  type JournalTopic,
} from '../data/portfolioData';
import { filterJournalEntries } from '../utils/portfolio';

const JOURNAL_TABS: { id: JournalTopic; label: string }[] = [
  { id: 'all', label: 'All Entries' },
  { id: 'education', label: 'Tech Education' },
  { id: 'software', label: 'Software Engineering' },
  { id: 'ai', label: 'AI & Emerging Tech' },
];

interface JournalSectionProps {
  onReaderChange?: (isOpen: boolean) => void;
}

export function JournalSection({ onReaderChange }: JournalSectionProps) {
  const [activeTopic, setActiveTopic] = useState<JournalTopic>('all');
  const [activeEntry, setActiveEntry] = useState<JournalEntry | null>(null);

  const visibleEntries = filterJournalEntries(JOURNAL_ENTRIES, activeTopic);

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

  return (
    <section
      id="journal"
      aria-labelledby="journal-heading"
      className="border-b border-[#283547] bg-[#111B28] py-20 md:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <div
          data-reveal
          className="flex flex-col justify-between gap-6 border-b border-[#283547] pb-8 xl:flex-row xl:items-end"
        >
          <div className="max-w-xl">
            <p className="font-mono text-xs tracking-wide text-[#8DA9C4]">
              Journal & Insights
            </p>
            <h2
              id="journal-heading"
              className="mt-3 font-display text-[clamp(1.75rem,2.8vw,2.35rem)] font-medium leading-[1.14] tracking-[-0.02em] text-[#F2F0E9]"
            >
              Notes on software, technology education & active learning.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Filter journal entries by topic"
            className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:shrink-0"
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
                  className={`inline-flex min-h-[40px] items-center rounded-[2px] border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    isSelected
                      ? 'border-[#8DA9C4] bg-[#182333] text-[#F2F0E9]'
                      : 'border-[#283547] bg-[#0B111A] text-[#8593A3] hover:border-[#8593A3] hover:text-[#F2F0E9]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          data-reveal-group
          data-testid="journal-list"
          className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3"
        >
          {visibleEntries.map((entry) => (
            <motion.article
              key={entry.slug}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              data-reveal-item
              className="group flex flex-col justify-between border border-[#283547] bg-[#0B111A] p-7 transition-colors duration-150 hover:border-[#8DA9C4]/70"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 border-b border-[#283547] pb-4 font-mono text-xs text-[#8593A3]">
                  <span className="text-[#8DA9C4]">{entry.topicLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.publishedLabel}</span>
                </div>

                <h3 className="mt-5 font-display text-lg font-medium leading-snug text-[#F2F0E9] transition-colors duration-150 group-hover:text-[#8DA9C4]">
                  {entry.title}
                </h3>

                <p className="mt-3 text-sm leading-[1.65] text-[#B5BFCA]">
                  {entry.summary}
                </p>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#283547] pt-4">
                <button
                  type="button"
                  onClick={() => setActiveEntry(entry)}
                  className="group/btn inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[#8DA9C4] transition-colors duration-150 hover:text-[#F2F0E9] cursor-pointer"
                >
                  <span>Read note</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 transition-transform duration-150 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </button>

                {entry.externalUrl && (
                  <a
                    href={entry.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1.5 font-mono text-[11px] text-[#8593A3] transition-colors duration-150 hover:text-[#F2F0E9]"
                  >
                    <span>DEV</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </motion.article>
          ))}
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
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111A]/85 p-4 backdrop-blur-sm md:p-8"
            onClick={() => setActiveEntry(null)}
          >
            <motion.div
              key={activeEntry.slug}
              initial={{ opacity: 0, y: 14, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-[2px] border border-[#283547] bg-[#111B28] text-[#F2F0E9]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#283547] bg-[#111B28]/95 px-6 py-4 backdrop-blur-sm">
                <p className="font-mono text-xs text-[#8593A3]">
                  <span className="text-[#8DA9C4]">
                    {activeEntry.topicLabel}
                  </span>
                  {' · '}
                  <span>{activeEntry.publishedLabel}</span>
                </p>

                <button
                  type="button"
                  onClick={() => setActiveEntry(null)}
                  aria-label="Close journal article"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#283547] bg-[#182333] text-[#F2F0E9] transition-colors duration-150 hover:border-[#8DA9C4] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <article className="p-6 md:p-8">
                <h3
                  id="journal-modal-title"
                  className="font-display text-2xl font-medium leading-tight tracking-[-0.015em] text-[#F2F0E9]"
                >
                  {activeEntry.title}
                </h3>

                <div className="mt-6 space-y-4 border-t border-[#283547] pt-6 text-[15px] leading-[1.75] text-[#B5BFCA]">
                  {activeEntry.paragraphs.map((paragraph) => (
                    <p key={paragraph.slice(0, 28)}>{paragraph}</p>
                  ))}
                </div>

                {activeEntry.externalUrl && (
                  <div className="mt-8 border-t border-[#283547] pt-6">
                    <a
                      href={activeEntry.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] border border-[#8DA9C4] bg-[#0B111A] px-4 py-2 text-xs font-medium text-[#F2F0E9] transition-colors duration-150 hover:bg-[#8DA9C4] hover:text-[#0B111A]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {activeEntry.externalLabel || 'Read external post'}
                      </span>
                    </a>
                  </div>
                )}
              </article>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
