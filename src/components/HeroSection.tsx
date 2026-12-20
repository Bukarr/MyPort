import { ArrowDownRight, ArrowRight, Download } from 'lucide-react';
import { PROFILE_MEDIA } from '../data/mediaAssets';
import {
  CORE_ROLES,
  DEFAULT_PROFILE_CONTENT,
  PROFILE,
  type DisplayPictureItem,
  type EditableProfileContent,
} from '../data/portfolioData';
import { downloadBukarrCv } from '../utils/cvPdf';
import { EditorialMediaFrame } from './EditorialMediaFrame';

interface HeroSectionProps {
  displayPicture?: DisplayPictureItem | null;
  isDisplayPictureLoading?: boolean;
  profileContent?: EditableProfileContent;
  onNavigateSection: (sectionId: string) => void;
  onContactClick: () => void;
  onDownloadCv?: () => void;
}

export function HeroSection({
  displayPicture,
  isDisplayPictureLoading = false,
  profileContent = DEFAULT_PROFILE_CONTENT,
  onNavigateSection,
  onContactClick,
  onDownloadCv,
}: HeroSectionProps) {
  const interestsSummary = profileContent.growingInterests
    .map((item) => item.title)
    .join(' · ');
  const heroImageUrl = displayPicture?.imageUrl || PROFILE_MEDIA.heroStudio.src;
  const heroImageAlt = displayPicture?.imageAlt || PROFILE.heroVisual.imageAlt;
  const heroCaption = displayPicture?.caption || PROFILE.heroVisual.caption;
  const isCustomPortrait = Boolean(displayPicture?.imageUrl);

  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="border-b border-hairline bg-canvas transition-colors duration-200"
    >
      <div className="mx-auto max-w-[1200px] px-6 pt-12 pb-12 md:px-10 md:pt-16 md:pb-16">
        {/* Split Hero Composition */}
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Positioning, Headline & Primary Actions */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <p
                data-hero-animate
                className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[12.5px] tracking-wide text-ink-muted sm:text-[13px]"
              >
                <span>{PROFILE.name}</span>
                <span aria-hidden="true" className="text-hairline">
                  ·
                </span>
                <span className="font-medium text-accent">{PROFILE.moniker}</span>
                <span aria-hidden="true" className="hidden text-hairline sm:inline">
                  ·
                </span>
                <span className="w-full sm:w-auto">
                  {profileContent.location}
                </span>
              </p>

              {profileContent.availabilityEnabled &&
                profileContent.availabilityText.trim() && (
                  <p
                    data-hero-animate
                    data-testid="hero-availability"
                    className="mt-3 flex items-center gap-2 font-mono text-xs text-accent"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block h-1.5 w-1.5 rounded-full bg-accent"
                    />
                    <span>{profileContent.availabilityText}</span>
                  </p>
                )}

              <h1
                id="hero-heading"
                data-hero-animate
                className="mt-5 font-display text-[clamp(2.25rem,4.3vw,3.85rem)] font-semibold leading-[1.08] tracking-[-0.032em] text-ink"
              >
                {profileContent.headline}
              </h1>

              <p
                data-hero-animate
                className="mt-6 max-w-[58ch] text-[15px] font-normal leading-[1.7] text-ink-secondary sm:text-base"
              >
                {profileContent.heroDescription}
              </p>

              {interestsSummary && (
                <p
                  data-hero-animate
                  className="mt-4 font-mono text-xs leading-relaxed text-ink-muted"
                >
                  Growing interests:{' '}
                  <span className="text-ink-secondary">{interestsSummary}</span>
                </p>
              )}
            </div>

            <div
              data-hero-animate
              className="mt-9 flex flex-wrap items-center gap-3.5"
            >
              <a
                href="#projects"
                onClick={(event) => {
                  event.preventDefault();
                  onNavigateSection('projects');
                }}
                className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-canvas whitespace-nowrap shrink-0 transition-all duration-150 hover:bg-accent hover:text-accent-ink active:scale-[0.98]"
              >
                <span>Explore Selected Projects</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>

              <button
                type="button"
                onClick={() => (onDownloadCv ? onDownloadCv() : downloadBukarrCv())}
                data-testid="hero-download-cv"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-hairline bg-surface px-5 py-2.5 text-sm font-medium text-ink whitespace-nowrap shrink-0 transition-all duration-150 hover:border-accent hover:text-accent active:scale-[0.98] cursor-pointer"
              >
                <Download className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Download CV</span>
              </button>

              <button
                type="button"
                onClick={onContactClick}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-hairline bg-surface px-5 py-2.5 text-sm font-medium text-ink whitespace-nowrap shrink-0 transition-all duration-150 hover:border-accent hover:text-accent active:scale-[0.98] cursor-pointer"
              >
                <span>Get in Touch</span>
              </button>
            </div>
          </div>

          {/* Right Column: Editorial Visual Frame with Parallax */}
          <div data-hero-animate className="flex flex-col lg:col-span-5">
            <figure className="flex h-full flex-col overflow-hidden rounded-xl border border-hairline bg-surface">
              <div className="relative min-h-[260px] flex-1 overflow-hidden lg:min-h-[340px]">
                <div data-hero-parallax className="h-[108%] w-full -translate-y-[4%]">
                  {isDisplayPictureLoading && !isCustomPortrait ? (
                    <div
                      className="h-full w-full bg-surface"
                      aria-hidden="true"
                    />
                  ) : (
                    <EditorialMediaFrame
                      key={isCustomPortrait ? displayPicture?.updatedAt : 'default-hero'}
                      imageUrl={heroImageUrl}
                      imageAlt={heroImageAlt}
                      objectPosition={isCustomPortrait ? 'top' : 'center'}
                      priority
                      width={displayPicture?.width ?? 1200}
                      height={displayPicture?.height ?? 900}
                      title={isCustomPortrait ? PROFILE.name : 'BUKARR Editorial Studio'}
                      className="h-full w-full"
                    />
                  )}
                </div>
              </div>
              <figcaption className="flex items-center justify-between gap-4 border-t border-hairline px-4 py-3 font-mono text-xs text-ink-muted">
                <span>{heroCaption}</span>
                <span className="tabular-nums text-ink-secondary">2026</span>
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Full-Width Four-Role Foundation Strip */}
        <div
          aria-label="Core professional roles"
          data-hero-animate
          className="mt-12 grid grid-cols-1 border-t border-hairline pt-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7"
        >
          {CORE_ROLES.map((role, idx) => (
            <button
              key={role.index}
              type="button"
              onClick={() => onNavigateSection(role.targetId)}
              className={`group flex flex-col items-start justify-start py-4 text-left transition-colors duration-150 lg:py-0 cursor-pointer ${
                idx > 0
                  ? 'border-t border-hairline sm:border-t-0 lg:border-l lg:pl-7'
                  : ''
              } ${idx >= 2 ? 'sm:border-t sm:border-hairline lg:border-t-0' : ''}`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="font-mono text-xs tabular-nums text-accent">
                  {role.index}.
                </span>
                <ArrowDownRight
                  className="h-4 w-4 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-ink"
                  aria-hidden="true"
                />
              </div>
              <h2 className="mt-3 font-display text-lg font-semibold tracking-[-0.015em] text-ink transition-colors duration-150 group-hover:text-accent">
                {role.title}
              </h2>
              <p className="mt-1.5 text-[13.5px] font-normal leading-[1.62] text-ink-muted">
                {role.summary}
              </p>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
