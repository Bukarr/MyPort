import { FOOTER_LINKS, PROFILE } from '../data/portfolioData';

interface FooterProps {
  onNavigateSection: (sectionId: string) => void;
}

export function Footer({ onNavigateSection }: FooterProps) {
  return (
    <footer className="bg-[#0B111A] py-8">
      <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-6 text-xs text-[#8593A3] sm:flex-row sm:items-center md:px-10">
        <p className="font-mono">
          © 2026 {PROFILE.name} ({PROFILE.moniker}) · {PROFILE.location}.
        </p>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-6"
        >
          {FOOTER_LINKS.map((link) => (
            <a
              key={link.id}
              href={link.href}
              onClick={(event) => {
                event.preventDefault();
                onNavigateSection(link.id);
              }}
              className="py-1 transition-colors duration-150 hover:text-[#F2F0E9]"
            >
              {link.label}
            </a>
          ))}
          <a
            href="#top"
            onClick={(event) => {
              event.preventDefault();
              onNavigateSection('top');
            }}
            className="py-1 font-mono text-[#8DA9C4] transition-colors duration-150 hover:text-[#F2F0E9]"
          >
            Back to top
          </a>
        </nav>
      </div>
    </footer>
  );
}
