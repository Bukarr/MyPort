import { CERTIFICATIONS_AND_RECOGNITION } from '../data/portfolioData';

export function CertificationsSection() {
  return (
    <section
      id="certifications"
      aria-labelledby="certifications-heading"
      className="border-b border-[#283547] bg-[#0B111A] py-20 md:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <div
          data-reveal
          className="flex flex-col justify-between gap-6 border-b border-[#283547] pb-8 md:flex-row md:items-end"
        >
          <div>
            <p className="font-mono text-xs tracking-wide text-[#8DA9C4]">
              Certifications & Achievements
            </p>
            <h2
              id="certifications-heading"
              className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium leading-[1.14] tracking-[-0.02em] text-[#F2F0E9]"
            >
              Verified credentials, awards & institutional recognition.
            </h2>
          </div>

          <p className="max-w-[42ch] text-sm leading-relaxed text-[#B5BFCA]">
            Formal technical certificates, hackathon placement, and departmental
            recognition from academic and community engagements.
          </p>
        </div>

        <div
          data-reveal-group
          className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2"
        >
          {CERTIFICATIONS_AND_RECOGNITION.map((item) => (
            <article
              key={item.id}
              data-reveal-item
              className="flex flex-col justify-between border border-[#283547] bg-[#111B28] p-6 transition-colors duration-200 hover:border-[#8DA9C4]/60"
            >
              <div>
                <div className="flex items-center justify-between gap-3 border-b border-[#283547] pb-3 font-mono text-xs">
                  <span className="text-[#8DA9C4]">{item.kind}</span>
                  {item.period && (
                    <span className="tabular-nums text-[#8593A3]">
                      {item.period}
                    </span>
                  )}
                </div>

                <h3 className="mt-4 font-display text-lg font-medium text-[#F2F0E9]">
                  {item.title}
                </h3>

                <p className="mt-1 font-mono text-xs text-[#B5BFCA]">
                  {item.issuer}
                </p>
              </div>

              <p className="mt-4 text-[13px] leading-relaxed text-[#8593A3]">
                {item.detail}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
