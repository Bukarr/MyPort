import {
  EXPERIENCE_TIMELINE,
  type ExperienceEntry,
} from '../data/portfolioData';

interface ExperienceSectionProps {
  experience?: ExperienceEntry[];
}

export function ExperienceSection({
  experience = EXPERIENCE_TIMELINE,
}: ExperienceSectionProps) {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="border-b border-hairline bg-surface py-20 md:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <div
          data-reveal
          className="flex flex-col justify-between gap-6 border-b border-hairline pb-8 md:flex-row md:items-end"
        >
          <div>
            <p className="font-mono text-xs tracking-wide text-accent">
              Experience & Leadership
            </p>
            <h2
              id="experience-heading"
              className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.14] tracking-[-0.025em] text-ink"
            >
              Teaching, industrial training & student leadership.
            </h2>
          </div>

          <p className="max-w-[42ch] text-sm font-normal leading-[1.68] text-ink-secondary">
            A verified record across classroom instruction, SIWES web development
            training, academic representation, and STEM advocacy in Zaria.
          </p>
        </div>

        {/* Clean Editorial Timeline */}
        <ol
          data-reveal-group
          data-testid="experience-timeline"
          className="mt-10 divide-y divide-hairline border-b border-hairline"
        >
          {experience.map((entry) => (
            <li
              key={entry.id}
              data-reveal-item
              className="grid grid-cols-1 gap-6 py-8 md:grid-cols-12 md:gap-8"
            >
              {/* Period & Category Column */}
              <div className="md:col-span-4">
                <p className="font-mono text-xs tabular-nums text-accent">
                  {entry.period}
                </p>
                <p className="mt-1.5 font-mono text-xs text-ink-muted">
                  {entry.category} · {entry.location}
                </p>
              </div>

              {/* Role & Details Column */}
              <div className="md:col-span-8">
                <h3 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
                  {entry.role}
                </h3>
                <p className="mt-1 text-sm font-medium text-accent">
                  {entry.organization}
                </p>

                <p className="mt-3 text-sm font-normal leading-[1.7] text-ink-secondary">
                  {entry.description}
                </p>

                <ul className="mt-4 space-y-2">
                  {entry.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 text-[13px] leading-relaxed text-ink-muted"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1 w-1 shrink-0 bg-accent"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
