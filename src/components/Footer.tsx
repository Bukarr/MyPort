import { FOOTER_LINKS, PROFILE } from '../data/portfolioData';

interface FooterProps {
  visibleSectionIds?: string[];
  onNavigateSection: (sectionId: string) => void;
}

export function Footer({ visibleSectionIds, onNavigateSection }: FooterProps) {
  const visibleSet = visibleSectionIds ? new Set(visibleSectionIds) : null;
  const links = visibleSet
    ? FOOTER_LINKS.filter((link) => visibleSet.has(link.id))
    : FOOTER_LINKS;

  return (
    <footer className="bg-canvas py-8 transition-colors duration-200">
      <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-6 text-xs text-ink-muted sm:flex-row sm:items-center md:px-10">
        <p className="font-mono">
          © 2026 {PROFILE.name} ({PROFILE.moniker}) · {PROFILE.location}.
        </p>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-6"
        >
          {links.map((link) => (
            <a
              key={link.id}
              href={link.href}
              onClick={(event) => {
                event.preventDefault();
                onNavigateSection(link.id);
              }}
              className="py-1 transition-colors duration-150 hover:text-ink"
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
            className="py-1 font-mono text-accent transition-colors duration-150 hover:text-ink"
          >
            Back to top
          </a>
        </nav>
      </div>
    </footer>
  );
}
