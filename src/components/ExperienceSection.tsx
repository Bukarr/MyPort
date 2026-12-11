import { EXPERIENCE_TIMELINE } from '../data/portfolioData';

export function ExperienceSection() {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="border-b border-[#283547] bg-[#111B28] py-20 md:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <div
          data-reveal
          className="flex flex-col justify-between gap-6 border-b border-[#283547] pb-8 md:flex-row md:items-end"
        >
          <div>
            <p className="font-mono text-xs tracking-wide text-[#8DA9C4]">
              Experience & Leadership
            </p>
            <h2
              id="experience-heading"
              className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium leading-[1.14] tracking-[-0.02em] text-[#F2F0E9]"
            >
              Teaching, industrial training & student leadership.
            </h2>
          </div>

          <p className="max-w-[42ch] text-sm leading-relaxed text-[#B5BFCA]">
            A verified record across classroom instruction, SIWES web development
            training, academic representation, and STEM advocacy in Zaria.
          </p>
        </div>

        {/* Clean Editorial Timeline */}
        <ol
          data-reveal-group
          className="mt-10 divide-y divide-[#283547] border-b border-[#283547]"
        >
          {EXPERIENCE_TIMELINE.map((entry) => (
            <li
              key={entry.id}
              data-reveal-item
              className="grid grid-cols-1 gap-6 py-8 md:grid-cols-12 md:gap-8"
            >
              {/* Period & Category Column */}
              <div className="md:col-span-4">
                <p className="font-mono text-xs tabular-nums text-[#8DA9C4]">
                  {entry.period}
                </p>
                <p className="mt-1.5 font-mono text-xs text-[#8593A3]">
                  {entry.category} · {entry.location}
                </p>
              </div>

              {/* Role & Details Column */}
              <div className="md:col-span-8">
                <h3 className="font-display text-xl font-medium text-[#F2F0E9]">
                  {entry.role}
                </h3>
                <p className="mt-1 text-sm font-medium text-[#8DA9C4]">
                  {entry.organization}
                </p>

                <p className="mt-3 text-sm leading-[1.68] text-[#B5BFCA]">
                  {entry.description}
                </p>

                <ul className="mt-4 space-y-2">
                  {entry.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 text-[13px] leading-relaxed text-[#8593A3]"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1 w-1 shrink-0 bg-[#8DA9C4]"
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
