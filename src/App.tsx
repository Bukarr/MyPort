import { MotionConfig } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { CaseStudyModal } from './components/CaseStudyModal';
import { CertificationsSection } from './components/CertificationsSection';
import { ContactSection } from './components/ContactSection';
import { ExperienceSection } from './components/ExperienceSection';
import { Footer } from './components/Footer';
import { GraphicDesignSection } from './components/GraphicDesignSection';
import { HeroSection } from './components/HeroSection';
import { JournalSection } from './components/JournalSection';
import { Navbar } from './components/Navbar';
import { SelectedProjectsSection } from './components/SelectedProjectsSection';
import { SELECTED_PROJECTS } from './data/portfolioData';
import { usePortfolioMotion } from './hooks/usePortfolioMotion';
import { getProjectBySlug } from './utils/portfolio';
import {
  applyThemeToDocument,
  getNextTheme,
  resolveInitialTheme,
  THEME_STORAGE_KEY,
  type ThemeMode,
} from './utils/theme';

const OBSERVED_SECTIONS = [
  'about',
  'projects',
  'design',
  'experience',
  'certifications',
  'journal',
  'contact',
];

export default function App() {
  const [selectedProjectSlug, setSelectedProjectSlug] = useState<string | null>(
    null
  );
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isJournalOpen, setIsJournalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('about');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') {
      return 'dark';
    }
    try {
      return resolveInitialTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      return 'dark';
    }
  });
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors in restricted browsing contexts
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => getNextTheme(prev));
  };

  const selectedProject = getProjectBySlug(
    SELECTED_PROJECTS,
    selectedProjectSlug
  );

  const isAnyOverlayOpen =
    Boolean(selectedProject) || isLightboxOpen || isJournalOpen;

  const { scrollToTarget } = usePortfolioMotion({
    isOverlayOpen: isAnyOverlayOpen,
  });

  // Dynamic canonical URL and OpenGraph URL resolution for SPA runtime
  useEffect(() => {
    const canonicalUrl = window.location.origin + window.location.pathname;
    let canonicalLink = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]'
    );
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    let ogUrlMeta = document.querySelector<HTMLMetaElement>(
      'meta[property="og:url"]'
    );
    if (!ogUrlMeta) {
      ogUrlMeta = document.createElement('meta');
      ogUrlMeta.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrlMeta);
    }
    ogUrlMeta.content = canonicalUrl;
  }, []);

  useEffect(() => {
    const elements = OBSERVED_SECTIONS.map((id) =>
      document.getElementById(id)
    ).filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      {
        rootMargin: '-25% 0px -55% 0px',
        threshold: [0.1, 0.35, 0.6],
      }
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  const handleNavigateSection = (sectionId: string) => {
    scrollToTarget(sectionId);
  };

  const handleContactClick = () => {
    scrollToTarget('contact');
    window.setTimeout(() => {
      nameInputRef.current?.focus({ preventScroll: true });
    }, 450);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-canvas text-ink transition-colors duration-200">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-canvas"
        >
          Skip to main content
        </a>

        <Navbar
          activeSection={activeSection}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onNavigateSection={handleNavigateSection}
          onContactClick={handleContactClick}
        />

        <main id="main-content">
          <HeroSection
            onNavigateSection={handleNavigateSection}
            onContactClick={handleContactClick}
          />

          <AboutSection />

          <SelectedProjectsSection onSelectProject={setSelectedProjectSlug} />

          <GraphicDesignSection onLightboxChange={setIsLightboxOpen} />

          <ExperienceSection />

          <CertificationsSection />

          <JournalSection onReaderChange={setIsJournalOpen} />

          <ContactSection nameInputRef={nameInputRef} />
        </main>

        <Footer onNavigateSection={handleNavigateSection} />

        <CaseStudyModal
          project={selectedProject}
          onSelectProject={setSelectedProjectSlug}
          onClose={() => setSelectedProjectSlug(null)}
        />
      </div>
    </MotionConfig>
  );
}
