import { Download } from 'lucide-react';
import {
  ABOUT_JOURNEY,
  CORE_ROLES,
  GROWING_INTERESTS,
  PROFILE,
  TECH_STACK,
} from '../data/portfolioData';
import { downloadBukarrCv } from '../utils/cvPdf';

interface AboutSectionProps {
  onDownloadCv?: () => void;
}

export function AboutSection({ onDownloadCv }: AboutSectionProps) {
  const coreDisciplines = CORE_ROLES.map((role) => role.title).join(' · ');

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="border-b border-hairline bg-canvas py-20 md:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left Column: Journey, Philosophy & Story */}
          <div data-reveal className="lg:col-span-7">
            <p className="font-mono text-xs tracking-wide text-accent">
              About
            </p>
            <h2
              id="about-heading"
              className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.14] tracking-[-0.025em] text-ink"
            >
              Journey, craft & educational purpose.
            </h2>

            <blockquote className="mt-8 border-y border-hairline py-5 font-display text-lg font-medium leading-[1.6] tracking-[-0.012em] text-ink">
              {ABOUT_JOURNEY.originQuote}
            </blockquote>

            <div className="mt-7 space-y-4 text-[15px] font-normal leading-[1.74] text-ink-secondary">
              {ABOUT_JOURNEY.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 32)}>{paragraph}</p>
              ))}
            </div>
          </div>

          {/* Right Column: Education, Profile Coordinates & Affiliations */}
          <div data-reveal className="space-y-8 lg:col-span-5">
            <div className="rounded-xl border border-hairline bg-surface p-7 transition-colors duration-200">
              <div className="flex items-center justify-between border-b border-hairline pb-4 font-mono text-xs">
                <span className="text-accent">Profile Summary</span>
                <span className="text-ink-muted">{PROFILE.location}</span>
              </div>

              <dl className="mt-5 divide-y divide-hairline text-sm">
                <div className="py-3">
                  <dt className="font-mono text-xs text-ink-muted">Name</dt>
                  <dd className="mt-1 font-medium text-ink">
                    {PROFILE.name} ({PROFILE.moniker})
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="font-mono text-xs text-ink-muted">
                    Core Disciplines
                  </dt>
                  <dd className="mt-1 text-ink-secondary">{coreDisciplines}</dd>
                </div>
                <div className="py-3">
                  <dt className="font-mono text-xs text-ink-muted">
                    Tech Stack
                  </dt>
                  <dd className="mt-1 font-mono text-xs text-ink">
                    {TECH_STACK.join(' · ')}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="font-mono text-xs text-ink-muted">
                    Education
                  </dt>
                  <dd className="mt-2 space-y-3">
                    {ABOUT_JOURNEY.education.map((edu) => (
                      <div key={edu.credential}>
                        <p className="font-medium text-ink">
                          {edu.credential}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {edu.institution} · {edu.period}
                        </p>
                      </div>
                    ))}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 border-t border-hairline pt-5">
                <button
                  type="button"
                  onClick={() =>
                    onDownloadCv ? onDownloadCv() : downloadBukarrCv()
                  }
                  data-testid="about-download-cv"
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-accent/70 bg-elevated px-4 py-2 text-xs font-medium text-ink transition-all duration-150 hover:bg-accent hover:text-accent-ink active:scale-[0.98] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download Curriculum Vitae (PDF)</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-hairline bg-surface p-7 transition-colors duration-200">
              <h3 className="font-mono text-xs text-accent">
                Community & Academic Affiliations
              </h3>
              <ul className="mt-4 divide-y divide-hairline/80 border-t border-hairline/80">
                {ABOUT_JOURNEY.affiliations.map((item) => (
                  <li key={item} className="py-2.5 text-[13px] text-ink-secondary">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Growing Interests — Explicitly framed as emerging exploration, not specialization */}
        <div className="mt-16 border-t border-hairline pt-12">
          <div
            data-reveal
            className="flex flex-col justify-between gap-4 md:flex-row md:items-end"
          >
            <div>
              <p className="font-mono text-xs tracking-wide text-accent">
                Growing Interests & Active Exploration
              </p>
              <h3 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-ink">
                Evolving technical curiosity beyond core practice.
              </h3>
            </div>
            <p className="max-w-[44ch] text-xs font-normal leading-relaxed text-ink-muted">
              Presented honestly as ongoing learning and experimentation—not as
              established specializations.
            </p>
          </div>

          <div
            data-reveal-group
            className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2"
          >
            {GROWING_INTERESTS.map((interest) => (
              <article
                key={interest.title}
                data-reveal-item
                className="flex flex-col justify-between rounded-xl border border-hairline bg-surface p-6 transition-colors duration-200 hover:border-accent/60"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-hairline pb-3 font-mono text-xs">
                    <span className="tabular-nums text-accent">
                      {interest.index}.
                    </span>
                    <span className="text-ink-muted">{interest.framing}</span>
                  </div>
                  <h4 className="mt-5 font-display text-lg font-semibold tracking-[-0.015em] text-ink">
                    {interest.title}
                  </h4>
                  <p className="mt-2.5 text-sm font-normal leading-[1.68] text-ink-secondary">
                    {interest.description}
                  </p>
                </div>

                <ul className="mt-5 space-y-2 border-t border-hairline pt-4">
                  {interest.focusPoints.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-muted"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1 w-1 shrink-0 bg-accent"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
