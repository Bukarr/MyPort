import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Moon,
  Sun,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { PROFILE, type JournalEntry } from '../data/portfolioData';
import { copyTextToClipboard } from '../utils/clipboard';
import { buildJournalShareUrl } from '../utils/cmsValidation';
import {
  applyRouteSeoMeta,
  DEFAULT_SITE_TITLE,
  upsertArticleJsonLd,
} from '../utils/seo';
import type { ThemeMode } from '../utils/theme';
import { RichArticleBody } from './RichArticleBody';
import { ScrollProgressBar } from './ScrollProgressBar';

interface JournalArticlePageProps {
  entry: JournalEntry | null;
  isLoading: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onReturnHome: () => void;
}

export function JournalArticlePage({
  entry,
  isLoading,
  theme,
  onToggleTheme,
  onReturnHome,
}: JournalArticlePageProps) {
  const [copied, setCopied] = useState(false);
  const isLight = theme === 'light';

  useEffect(() => {
    if (entry) {
      applyRouteSeoMeta({
        pathname: `/journal/${entry.slug}`,
        title: `${entry.title} — ${PROFILE.moniker}`,
        description: entry.summary,
        ogType: 'article',
      });
      const cleanupJsonLd = upsertArticleJsonLd(entry);
      return () => {
        cleanupJsonLd();
        document.title = DEFAULT_SITE_TITLE;
      };
    }
    if (!isLoading) {
      document.title = `Article Not Found — ${PROFILE.moniker}`;
    }
    const cleanupJsonLd = upsertArticleJsonLd(null);
    return () => {
      cleanupJsonLd();
      document.title = DEFAULT_SITE_TITLE;
    };
  }, [entry, isLoading]);

  const handleCopyShareLink = async () => {
    if (!entry) return;
    const shareUrl = buildJournalShareUrl(entry);
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <div
      className="min-h-screen bg-canvas text-ink transition-colors duration-200"
      data-testid="journal-article-page"
    >
      <ScrollProgressBar />
      <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[920px] items-center justify-between gap-4 px-6 md:px-10">
          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Portfolio</span>
          </button>

          <div className="flex items-center gap-2.5">
            {entry && (
              <button
                type="button"
                data-testid="article-page-copy-link"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
              >
                {copied ? (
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
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                isLight ? 'Switch to dark theme' : 'Switch to light theme'
              }
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
            >
              {isLight ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[780px] px-6 py-14 md:px-10 md:py-20">
        {isLoading ? (
          <div className="rounded-xl border border-hairline bg-surface p-10 text-center font-mono text-xs text-ink-secondary">
            Loading article...
          </div>
        ) : !entry ? (
          <div
            data-testid="journal-article-not-found"
            className="rounded-xl border border-hairline bg-surface px-8 py-14 text-center"
          >
            <p className="font-mono text-xs text-accent">Journal</p>
            <h1 className="mt-3 font-display text-2xl font-semibold text-ink">
              Article not found
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-secondary">
              This journal link may be incomplete or was removed. Ask the author
              for the full shareable link or return to the portfolio.
            </p>
            <button
              type="button"
              onClick={onReturnHome}
              className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-5 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Return to Portfolio</span>
            </button>
          </div>
        ) : (
          <article className="rounded-xl border border-hairline bg-surface p-7 md:p-12">
            <div className="flex flex-wrap items-center gap-2 border-b border-hairline pb-5 font-mono text-xs text-ink-muted">
              <span className="text-accent">{entry.topicLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{entry.publishedLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{PROFILE.name}</span>
            </div>

            <h1 className="mt-7 font-display text-[clamp(1.75rem,3.4vw,2.5rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-ink">
              {entry.title}
            </h1>

            <p className="mt-4 text-base font-normal leading-[1.7] text-ink-secondary">
              {entry.summary}
            </p>

            <div className="mt-8 border-t border-hairline pt-8">
              <RichArticleBody
                paragraphs={entry.paragraphs}
                keyPrefix={entry.slug}
              />
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6">
              <div className="flex items-center gap-3">
                <img
                  src={
                    isLight
                      ? '/assets/brand/bukarr-logo-light.png?v=2'
                      : '/assets/brand/bukarr-logo-dark.png?v=2'
                  }
                  alt={PROFILE.moniker}
                  width={32}
                  height={32}
                  className="h-8 w-8 object-contain"
                />
                <div>
                  <p className="font-display text-sm font-semibold text-ink">
                    {PROFILE.name}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted">
                    {PROFILE.location}
                  </p>
                </div>
              </div>

              {entry.externalUrl && (
                <a
                  href={entry.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-accent bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-accent hover:text-accent-ink"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{entry.externalLabel || 'Read external post'}</span>
                </a>
              )}
            </div>
          </article>
        )}
      </main>
    </div>
  );
}
