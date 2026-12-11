import {
  ABOUT_JOURNEY,
  CORE_ROLES,
  GROWING_INTERESTS,
  PROFILE,
} from '../data/portfolioData';

export function AboutSection() {
  const coreDisciplines = CORE_ROLES.map((role) => role.title).join(' · ');

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="border-b border-[#283547] bg-[#0B111A] py-20 md:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left Column: Journey, Philosophy & Story */}
          <div data-reveal className="lg:col-span-7">
            <p className="font-mono text-xs tracking-wide text-[#8DA9C4]">
              About
            </p>
            <h2
              id="about-heading"
              className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium leading-[1.14] tracking-[-0.02em] text-[#F2F0E9]"
            >
              Journey, craft & educational purpose.
            </h2>

            <blockquote className="mt-8 border-y border-[#283547] py-5 font-display text-lg leading-relaxed text-[#F2F0E9]">
              {ABOUT_JOURNEY.originQuote}
            </blockquote>

            <div className="mt-7 space-y-4 text-[15px] leading-[1.7] text-[#B5BFCA]">
              {ABOUT_JOURNEY.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 32)}>{paragraph}</p>
              ))}
            </div>
          </div>

          {/* Right Column: Education, Profile Coordinates & Affiliations */}
          <div data-reveal className="space-y-8 lg:col-span-5">
            <div className="border border-[#283547] bg-[#111B28] p-7">
              <div className="flex items-center justify-between border-b border-[#283547] pb-4 font-mono text-xs">
                <span className="text-[#8DA9C4]">Profile Summary</span>
                <span className="text-[#8593A3]">{PROFILE.location}</span>
              </div>

              <dl className="mt-5 divide-y divide-[#283547] text-sm">
                <div className="py-3">
                  <dt className="font-mono text-xs text-[#8593A3]">Name</dt>
                  <dd className="mt-1 font-medium text-[#F2F0E9]">
                    {PROFILE.name} ({PROFILE.moniker})
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="font-mono text-xs text-[#8593A3]">
                    Core Disciplines
                  </dt>
                  <dd className="mt-1 text-[#B5BFCA]">{coreDisciplines}</dd>
                </div>
                <div className="py-3">
                  <dt className="font-mono text-xs text-[#8593A3]">
                    Education
                  </dt>
                  <dd className="mt-2 space-y-3">
                    {ABOUT_JOURNEY.education.map((edu) => (
                      <div key={edu.credential}>
                        <p className="font-medium text-[#F2F0E9]">
                          {edu.credential}
                        </p>
                        <p className="text-xs text-[#8593A3]">
                          {edu.institution} · {edu.period}
                        </p>
                      </div>
                    ))}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="border border-[#283547] bg-[#111B28] p-7">
              <h3 className="font-mono text-xs text-[#8DA9C4]">
                Community & Academic Affiliations
              </h3>
              <ul className="mt-4 divide-y divide-[#283547]/80 border-t border-[#283547]/80">
                {ABOUT_JOURNEY.affiliations.map((item) => (
                  <li key={item} className="py-2.5 text-[13px] text-[#B5BFCA]">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Growing Interests — Explicitly framed as emerging exploration, not specialization */}
        <div className="mt-16 border-t border-[#283547] pt-12">
          <div
            data-reveal
            className="flex flex-col justify-between gap-4 md:flex-row md:items-end"
          >
            <div>
              <p className="font-mono text-xs tracking-wide text-[#8DA9C4]">
                Growing Interests & Active Exploration
              </p>
              <h3 className="mt-2 font-display text-2xl font-medium tracking-[-0.015em] text-[#F2F0E9]">
                Evolving technical curiosity beyond core practice.
              </h3>
            </div>
            <p className="max-w-[44ch] text-xs leading-relaxed text-[#8593A3]">
              Presented honestly as ongoing learning and experimentation—not as
              established specializations.
            </p>
          </div>

          <div
            data-reveal-group
            className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3"
          >
            {GROWING_INTERESTS.map((interest) => (
              <article
                key={interest.title}
                data-reveal-item
                className="flex flex-col justify-between border border-[#283547] bg-[#111B28] p-6 transition-colors duration-200 hover:border-[#8DA9C4]/60"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-[#283547] pb-3 font-mono text-xs">
                    <span className="tabular-nums text-[#8DA9C4]">
                      {interest.index}.
                    </span>
                    <span className="text-[#8593A3]">{interest.framing}</span>
                  </div>
                  <h4 className="mt-5 font-display text-lg font-medium text-[#F2F0E9]">
                    {interest.title}
                  </h4>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#B5BFCA]">
                    {interest.description}
                  </p>
                </div>

                <ul className="mt-5 space-y-2 border-t border-[#283547] pt-4">
                  {interest.focusPoints.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-xs leading-relaxed text-[#8593A3]"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1 w-1 shrink-0 bg-[#8DA9C4]"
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
