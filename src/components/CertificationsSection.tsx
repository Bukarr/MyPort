import {
  Award,
  ExternalLink,
  Loader2,
  Maximize2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { CertificateItem } from '../data/portfolioData';

interface CertificationsSectionProps {
  certificates: CertificateItem[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onLightboxChange?: (isOpen: boolean) => void;
}

export function CertificationsSection({
  certificates,
  isLoading,
  error,
  onRetry,
  onLightboxChange,
}: CertificationsSectionProps) {
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(
    null
  );

  useEffect(() => {
    onLightboxChange?.(selectedCert !== null);
  }, [selectedCert, onLightboxChange]);

  useEffect(() => {
    if (!selectedCert) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedCert(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedCert]);

  return (
    <section
      id="certifications"
      aria-labelledby="certifications-heading"
      className="border-b border-hairline bg-canvas py-20 md:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <div
          data-reveal
          className="flex flex-col justify-between gap-6 border-b border-hairline pb-8 md:flex-row md:items-end"
        >
          <div>
            <p className="font-mono text-xs tracking-wide text-accent">
              Certifications & Achievements
            </p>
            <h2
              id="certifications-heading"
              className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.14] tracking-[-0.025em] text-ink"
            >
              Verified credentials, awards & institutional recognition.
            </h2>
          </div>

          <p className="max-w-[42ch] text-sm font-normal leading-[1.68] text-ink-secondary">
            Formal technical certificates, hackathon placement, and
            departmental recognition from academic and community engagements.
          </p>
        </div>

        {isLoading ? (
          <div
            data-testid="certificates-loading-state"
            className="mt-10 flex min-h-[240px] items-center justify-center rounded-xl border border-hairline bg-surface/60 px-6 py-14"
          >
            <div className="flex items-center gap-3 font-mono text-xs text-ink-secondary">
              <Loader2
                className="h-4 w-4 animate-spin text-accent"
                aria-hidden="true"
              />
              <span>Loading verified credentials...</span>
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="mt-10 flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-hairline bg-surface px-6 py-12 text-center"
          >
            <p className="text-sm text-ink-secondary">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-hairline bg-elevated px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-accent cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : certificates.length === 0 ? (
          <div
            data-testid="certificates-empty-state"
            className="mt-10 flex flex-col items-center justify-center rounded-xl border border-hairline bg-surface px-6 py-16 text-center"
          >
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-hairline bg-canvas text-accent">
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-4 font-mono text-xs tracking-wide text-accent">
              Credentials Archive
            </p>
            <h3 className="mt-2 font-display text-lg font-semibold tracking-[-0.015em] text-ink">
              No certificates published yet.
            </h3>
            <p className="mt-2 max-w-md text-sm font-normal leading-[1.68] text-ink-secondary">
              Verified technical certifications, hackathon awards, and
              institutional recognition will be displayed here once added.
            </p>
          </div>
        ) : (
          <div
            data-reveal-group
            data-testid="certificates-grid"
            className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2"
          >
            {certificates.map((item) => (
              <article
                key={item.id}
                data-reveal-item
                data-testid="certificate-card"
                className="group flex flex-col justify-between overflow-hidden rounded-xl border border-hairline bg-surface transition-colors duration-200 hover:border-accent/60"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedCert(item)}
                    aria-label={`Inspect certificate: ${item.title}`}
                    className="relative block aspect-[16/10] w-full overflow-hidden border-b border-hairline bg-canvas text-left cursor-pointer focus-visible:outline-offset-[-2px]"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B111A]/40 via-transparent to-transparent opacity-50 transition-opacity duration-200 group-hover:opacity-75"
                    />
                    <div className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-md border border-[#283547] bg-[#0B111A]/85 px-2.5 py-1.5 font-mono text-[11px] text-[#F2F0E9] opacity-0 transition-all duration-200 translate-y-1 group-hover:translate-y-0 group-hover:opacity-100">
                      <Maximize2
                        className="h-3 w-3 text-[#8DA9C4]"
                        aria-hidden="true"
                      />
                      <span>Inspect</span>
                    </div>
                  </button>

                  <div className="p-6">
                    <div className="flex items-center justify-between gap-3 border-b border-hairline pb-3 font-mono text-xs">
                      <span className="text-accent">{item.kind}</span>
                      {item.issueDate && (
                        <span className="tabular-nums text-ink-muted">
                          {item.issueDate}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-4 font-display text-lg font-semibold tracking-[-0.015em] text-ink">
                      {item.title}
                    </h3>

                    <p className="mt-1 font-mono text-xs text-ink-secondary">
                      {item.issuer}
                    </p>

                    <p className="mt-3 text-[13.5px] font-normal leading-[1.64] text-ink-muted">
                      {item.detail}
                    </p>
                  </div>
                </div>

                {item.credentialUrl && (
                  <div className="border-t border-hairline px-6 py-3.5">
                    <a
                      href={item.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-xs text-accent transition-colors duration-150 hover:text-ink"
                    >
                      <span>Verify Credential</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Certificate Lightbox Modal */}
      <AnimatePresence>
        {selectedCert && (
          <motion.div
            key="certificate-lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="certificate-lightbox-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111A]/85 p-4 backdrop-blur-sm md:p-8"
            onClick={() => setSelectedCert(null)}
          >
            <motion.div
              key={selectedCert.id}
              initial={{ opacity: 0, y: 14, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-hairline bg-surface text-ink"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-hairline bg-surface/95 px-6 py-4 backdrop-blur-sm">
                <p className="font-mono text-xs text-ink-muted">
                  <span className="text-accent">{selectedCert.kind}</span>
                  {' · '}
                  <span className="tabular-nums text-ink-secondary">
                    {selectedCert.issueDate}
                  </span>
                </p>

                <button
                  type="button"
                  onClick={() => setSelectedCert(null)}
                  aria-label="Close certificate preview"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink transition-colors duration-150 hover:border-accent cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="w-full border-b border-hairline bg-canvas p-4 md:p-6">
                <img
                  src={selectedCert.imageUrl}
                  alt={selectedCert.imageAlt}
                  className="mx-auto max-h-[58vh] w-full object-contain"
                />
              </div>

              <div className="p-6 md:p-8">
                <h3
                  id="certificate-lightbox-title"
                  className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink"
                >
                  {selectedCert.title}
                </h3>
                <p className="mt-1 font-mono text-xs text-ink-secondary">
                  {selectedCert.issuer} · {selectedCert.issueDate}
                </p>
                <p className="mt-4 text-sm font-normal leading-[1.7] text-ink-secondary">
                  {selectedCert.detail}
                </p>

                {selectedCert.credentialUrl && (
                  <div className="mt-6 border-t border-hairline pt-5">
                    <a
                      href={selectedCert.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Credential Verification</span>
                    </a>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
