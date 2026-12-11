import { Menu, X } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react';
import { useState, type MouseEvent } from 'react';

interface NavbarProps {
  activeSection: string;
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
  onNavigateSection,
  onContactClick,
}: NavbarProps) {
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

  return (
    <header className="sticky top-0 z-40 border-b border-[#283547] bg-[#0B111A]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-6 md:px-10">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(event) => handleLinkSelect(event, 'top')}
          className="font-display text-base font-bold tracking-[0.14em] text-[#F2F0E9] whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#8DA9C4]"
        >
          BUKARR
        </a>

        {/* Zone 2: 5 concise single-line text nav links with animated indicator */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 lg:gap-8"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.id}
                href={link.href}
                aria-current={isActive ? 'location' : undefined}
                onClick={(event) => handleLinkSelect(event, link.id)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive
                    ? 'text-[#F2F0E9]'
                    : 'text-[#B5BFCA] hover:text-[#F2F0E9]'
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
                    className="absolute inset-x-0 -bottom-0.5 h-px bg-[#8DA9C4]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action on desktop, menu toggle on mobile */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onContactClick}
            className="hidden md:inline-flex min-h-[40px] items-center justify-center rounded-[2px] border border-[#8DA9C4] bg-[#111B28] px-4 py-2 text-xs font-medium tracking-wide text-[#F2F0E9] whitespace-nowrap shrink-0 transition-all duration-150 hover:bg-[#8DA9C4] hover:text-[#0B111A] active:scale-[0.98] cursor-pointer"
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
            className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] border border-[#283547] bg-[#111B28] text-[#F2F0E9] transition-colors duration-150 hover:border-[#8DA9C4] md:hidden cursor-pointer"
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
        className="h-[1px] w-full origin-left bg-[#8DA9C4]/70"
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
            className="border-t border-[#283547] bg-[#0B111A] px-6 py-5 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {MOBILE_NAV_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={link.href}
                  onClick={(event) => handleLinkSelect(event, link.id)}
                  className={`flex min-h-[44px] items-center justify-between border-b border-[#283547]/60 text-sm font-medium transition-colors duration-150 ${
                    activeSection === link.id
                      ? 'text-[#F2F0E9]'
                      : 'text-[#B5BFCA] hover:text-[#F2F0E9]'
                  }`}
                >
                  <span>{link.label}</span>
                  {activeSection === link.id && (
                    <span className="h-1.5 w-1.5 bg-[#8DA9C4]" aria-hidden="true" />
                  )}
                </a>
              ))}
              <div className="pt-4">
                <button
                  type="button"
                  onClick={handleMobileContact}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-[2px] border border-[#8DA9C4] bg-[#182333] px-4 py-2.5 text-sm font-medium text-[#F2F0E9] transition-colors duration-150 hover:bg-[#8DA9C4] hover:text-[#0B111A] cursor-pointer"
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
