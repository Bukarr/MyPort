import { ArrowDownRight, ArrowRight } from 'lucide-react';
import {
  CORE_ROLES,
  GROWING_INTERESTS,
  PROFILE,
} from '../data/portfolioData';
import { EditorialMediaFrame } from './EditorialMediaFrame';

interface HeroSectionProps {
  onNavigateSection: (sectionId: string) => void;
  onContactClick: () => void;
}

export function HeroSection({
  onNavigateSection,
  onContactClick,
}: HeroSectionProps) {
  const interestsSummary = GROWING_INTERESTS.map((item) => item.title).join(
    ' · '
  );

  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="border-b border-[#283547] bg-[#0B111A]"
    >
      <div className="mx-auto max-w-[1200px] px-6 pt-12 pb-12 md:px-10 md:pt-16 md:pb-16">
        {/* Split Hero Composition */}
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Positioning, Headline & Primary Actions */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <p
                data-hero-animate
                className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[13px] tracking-wide text-[#8593A3]"
              >
                <span>{PROFILE.name}</span>
                <span aria-hidden="true" className="text-[#283547]">
                  ·
                </span>
                <span className="text-[#8DA9C4]">{PROFILE.moniker}</span>
                <span aria-hidden="true" className="hidden text-[#283547] sm:inline">
                  ·
                </span>
                <span className="w-full sm:w-auto">{PROFILE.location}</span>
              </p>

              <h1
                id="hero-heading"
                data-hero-animate
                className="mt-5 font-display text-[clamp(2.35rem,4.1vw,3.75rem)] font-medium leading-[1.06] tracking-[-0.025em] text-[#F2F0E9]"
              >
                {PROFILE.headline}
              </h1>

              <p
                data-hero-animate
                className="mt-6 max-w-[60ch] text-base leading-[1.68] text-[#B5BFCA]"
              >
                {PROFILE.heroDescription}
              </p>

              <p
                data-hero-animate
                className="mt-4 font-mono text-xs text-[#8593A3]"
              >
                Growing interests:{' '}
                <span className="text-[#B5BFCA]">{interestsSummary}</span>
              </p>
            </div>

            <div
              data-hero-animate
              className="mt-9 flex flex-wrap items-center gap-4"
            >
              <a
                href="#projects"
                onClick={(event) => {
                  event.preventDefault();
                  onNavigateSection('projects');
                }}
                className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-[2px] bg-[#F2F0E9] px-5 py-2.5 text-sm font-medium text-[#0B111A] whitespace-nowrap shrink-0 transition-all duration-150 hover:bg-[#8DA9C4] active:scale-[0.98]"
              >
                <span>Explore Selected Projects</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>

              <button
                type="button"
                onClick={onContactClick}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[2px] border border-[#283547] bg-[#111B28] px-5 py-2.5 text-sm font-medium text-[#F2F0E9] whitespace-nowrap shrink-0 transition-all duration-150 hover:border-[#8DA9C4] hover:text-[#8DA9C4] active:scale-[0.98] cursor-pointer"
              >
                <span>Get in Touch</span>
              </button>
            </div>
          </div>

          {/* Right Column: Editorial Visual Frame with Parallax */}
          <div data-hero-animate className="flex flex-col lg:col-span-5">
            <figure className="flex h-full flex-col border border-[#283547] bg-[#111B28]">
              <div className="relative min-h-[260px] flex-1 overflow-hidden lg:min-h-[340px]">
                <div data-hero-parallax className="h-[108%] w-full -translate-y-[4%]">
                  <EditorialMediaFrame
                    imageUrl={PROFILE.heroVisual.imageUrl}
                    imageAlt={PROFILE.heroVisual.imageAlt}
                    priority
                    width={1200}
                    height={900}
                    title="BUKARR Editorial Studio"
                    className="h-full w-full"
                  />
                </div>
              </div>
              <figcaption className="flex items-center justify-between gap-4 border-t border-[#283547] px-4 py-3 font-mono text-xs text-[#8593A3]">
                <span>{PROFILE.heroVisual.caption}</span>
                <span className="tabular-nums text-[#B5BFCA]">2026</span>
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Full-Width Four-Role Foundation Strip */}
        <div
          aria-label="Core professional roles"
          data-hero-animate
          className="mt-12 grid grid-cols-1 border-t border-[#283547] pt-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7"
        >
          {CORE_ROLES.map((role, idx) => (
            <button
              key={role.index}
              type="button"
              onClick={() => onNavigateSection(role.targetId)}
              className={`group flex flex-col items-start justify-between py-4 text-left transition-colors duration-150 lg:py-0 cursor-pointer ${
                idx > 0
                  ? 'border-t border-[#283547] sm:border-t-0 lg:border-l lg:pl-7'
                  : ''
              } ${idx >= 2 ? 'sm:border-t sm:border-[#283547] lg:border-t-0' : ''}`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="font-mono text-xs tabular-nums text-[#8DA9C4]">
                  {role.index}.
                </span>
                <ArrowDownRight
                  className="h-4 w-4 text-[#8593A3] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-[#F2F0E9]"
                  aria-hidden="true"
                />
              </div>
              <h2 className="mt-3 font-display text-lg font-medium text-[#F2F0E9] transition-colors duration-150 group-hover:text-[#8DA9C4]">
                {role.title}
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#8593A3]">
                {role.summary}
              </p>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
