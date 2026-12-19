import { Menu, Moon, Sun, X } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react';
import { useState, type MouseEvent } from 'react';
import type { ThemeMode } from '../utils/theme';

interface NavbarProps {
  activeSection: string;
  visibleSectionIds?: string[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigateSection: (sectionId: string) => void;
  onContactClick: () => void;
}

const NAV_LINKS = [
  { id: 'about', label: 'About', href: '#about' },
  { id: 'projects', label: 'Projects', href: '#projects' },
  { id: 'design', label: 'Design', href: '#design' },
  { id: 'experience', label: 'Experience', href: '#experience' },
  { id: 'journal', label: 'Journal', href: '#journal' },
];

const MOBILE_NAV_LINKS = [
  ...NAV_LINKS,
  { id: 'certifications', label: 'Certifications', href: '#certifications' },
];

export function Navbar({
  activeSection,
  visibleSectionIds,
  theme,
  onToggleTheme,
  onNavigateSection,
  onContactClick,
}: NavbarProps) {
  const visibleSet = visibleSectionIds ? new Set(visibleSectionIds) : null;
  const filteredNavLinks = visibleSet
    ? NAV_LINKS.filter((link) => visibleSet.has(link.id))
    : NAV_LINKS;
  const filteredMobileNavLinks = visibleSet
    ? MOBILE_NAV_LINKS.filter((link) => visibleSet.has(link.id))
    : MOBILE_NAV_LINKS;

  const [mobileOpen, setMobileOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  const handleLinkSelect = (
    event: MouseEvent<HTMLAnchorElement>,
    targetId: string
  ) => {
    event.preventDefault();
    if (mobileOpen) {
      setMobileOpen(false);
      window.setTimeout(() => {
        onNavigateSection(targetId);
      }, 60);
    } else {
      onNavigateSection(targetId);
    }
  };

  const handleMobileContact = () => {
    setMobileOpen(false);
    window.setTimeout(() => {
      onContactClick();
    }, 60);
  };

  const isLight = theme === 'light';

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/95 backdrop-blur-sm transition-colors duration-200">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-6 px-6 md:px-10">
        {/* Zone 1: Brand logo mark */}
        <a
          href="#top"
          aria-label="BUKARR — Back to top"
          onClick={(event) => handleLinkSelect(event, 'top')}
          className="inline-flex items-center shrink-0 rounded-lg py-1 transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <img
            src={
              isLight
                ? '/assets/brand/bukarr-logo-light.png?v=2'
                : '/assets/brand/bukarr-logo-dark.png?v=2'
            }
            alt="BUKARR"
            width={36}
            height={36}
            draggable={false}
            className="h-9 w-9 object-contain select-none"
          />
        </a>

        {/* Zone 2: 5 concise single-line text nav links with animated indicator */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 lg:gap-8"
        >
          {filteredNavLinks.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.id}
                href={link.href}
                aria-current={isActive ? 'location' : undefined}
                onClick={(event) => handleLinkSelect(event, link.id)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive
                    ? 'text-ink'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {link.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    aria-hidden="true"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 36 }
                    }
                    className="absolute inset-x-0 -bottom-0.5 h-px bg-accent"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Minimal theme toggle + primary action on desktop, menu toggle on mobile */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="theme-toggle"
            onClick={onToggleTheme}
            aria-label={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
            aria-pressed={isLight}
            title={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
            className="inline-flex h-11 w-11 md:h-10 md:w-10 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors duration-150 hover:border-accent hover:text-accent cursor-pointer"
          >
            {isLight ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onContactClick}
            className="hidden md:inline-flex min-h-[40px] items-center justify-center rounded-lg border border-accent bg-surface px-4 py-2 text-xs font-medium tracking-wide text-ink whitespace-nowrap shrink-0 transition-all duration-150 hover:bg-accent hover:text-accent-ink active:scale-[0.98] cursor-pointer"
          >
            Get in Touch
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={
              mobileOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors duration-150 hover:border-accent md:hidden cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Scroll Progress Hairline */}
      <motion.div
        aria-hidden="true"
        style={{
          scaleX: prefersReducedMotion ? scrollYProgress : smoothProgress,
        }}
        className="h-[1px] w-full origin-left bg-accent/70"
      />

      {/* Mobile navigation drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            key="mobile-nav"
            id="mobile-navigation"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="border-t border-hairline bg-canvas px-6 py-5 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {filteredMobileNavLinks.map((link) => (
                <a
                  key={link.id}
                  href={link.href}
                  onClick={(event) => handleLinkSelect(event, link.id)}
                  className={`flex min-h-[44px] items-center justify-between border-b border-hairline/60 text-sm font-medium transition-colors duration-150 ${
                    activeSection === link.id
                      ? 'text-ink'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <span>{link.label}</span>
                  {activeSection === link.id && (
                    <span className="h-1.5 w-1.5 bg-accent" aria-hidden="true" />
                  )}
                </a>
              ))}
              <div className="pt-4">
                <button
                  type="button"
                  onClick={handleMobileContact}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-accent bg-elevated px-4 py-2.5 text-sm font-medium text-ink transition-colors duration-150 hover:bg-accent hover:text-accent-ink cursor-pointer"
                >
                  Get in Touch
                </button>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
