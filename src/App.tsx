import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AdminDashboard } from './components/AdminDashboard';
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
import type { CertificateItem, TechProjectItem } from './data/portfolioData';
import { usePortfolioMotion } from './hooks/usePortfolioMotion';
import { fetchCertificates, fetchProjects } from './utils/cmsStorage';
import { downloadBukarrCv } from './utils/cvPdf';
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

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [selectedProjectSlug, setSelectedProjectSlug] = useState<string | null>(
    null
  );
  const [isDesignLightboxOpen, setIsDesignLightboxOpen] = useState(false);
  const [isCertLightboxOpen, setIsCertLightboxOpen] = useState(false);
  const [isJournalOpen, setIsJournalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('about');

  const [projects, setProjects] = useState<TechProjectItem[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState<string | null>(null);

  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [isLoadingCerts, setIsLoadingCerts] = useState(true);
  const [certsError, setCertsError] = useState<string | null>(null);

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

  const isAdminRoute = isAdminPath(pathname);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors in restricted browsing contexts
    }
  }, [theme]);

  const loadProjects = useCallback(async () => {
    setIsLoadingProjects(true);
    setProjectsError(null);
    try {
      const loaded = await fetchProjects();
      setProjects(loaded);
    } catch (err) {
      setProjectsError(
        err instanceof Error ? err.message : 'Unable to load tech projects.'
      );
    } finally {
      setIsLoadingProjects(false);
    }
  }, []);

  const loadCertificates = useCallback(async () => {
    setIsLoadingCerts(true);
    setCertsError(null);
    try {
      const loaded = await fetchCertificates();
      setCertificates(loaded);
    } catch (err) {
      setCertsError(
        err instanceof Error ? err.message : 'Unable to load certificates.'
      );
    } finally {
      setIsLoadingCerts(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdminRoute) {
      void loadProjects();
      void loadCertificates();
    }
  }, [isAdminRoute, loadProjects, loadCertificates]);

  const handleToggleTheme = () => {
    setTheme((prev) => getNextTheme(prev));
  };

  const handleReturnHome = () => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
      setPathname('/');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const selectedProject = getProjectBySlug(projects, selectedProjectSlug);

  const isAnyOverlayOpen =
    Boolean(selectedProject) ||
    isDesignLightboxOpen ||
    isCertLightboxOpen ||
    isJournalOpen;

  const { scrollToTarget } = usePortfolioMotion({
    isOverlayOpen: isAnyOverlayOpen || isAdminRoute,
  });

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
  }, [pathname]);

  useEffect(() => {
    if (isAdminRoute) return;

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
  }, [isAdminRoute]);

  const handleNavigateSection = (sectionId: string) => {
    scrollToTarget(sectionId);
  };

  const handleContactClick = () => {
    scrollToTarget('contact');
    window.setTimeout(() => {
      nameInputRef.current?.focus({ preventScroll: true });
    }, 450);
  };

  const handleDownloadCv = () => {
    downloadBukarrCv({ projects, certifications: certificates });
  };

  if (isAdminRoute) {
    return (
      <MotionConfig reducedMotion="user">
        <AdminDashboard
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onReturnHome={handleReturnHome}
          onPublicPortfolioRefresh={() => {
            void loadProjects();
            void loadCertificates();
          }}
        />
      </MotionConfig>
    );
  }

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
            onDownloadCv={handleDownloadCv}
          />

          <AboutSection onDownloadCv={handleDownloadCv} />

          <SelectedProjectsSection
            projects={projects}
            isLoading={isLoadingProjects}
            error={projectsError}
            onRetry={() => void loadProjects()}
            onSelectProject={setSelectedProjectSlug}
          />

          <GraphicDesignSection onLightboxChange={setIsDesignLightboxOpen} />

          <ExperienceSection />

          <CertificationsSection
            certificates={certificates}
            isLoading={isLoadingCerts}
            error={certsError}
            onRetry={() => void loadCertificates()}
            onLightboxChange={setIsCertLightboxOpen}
          />

          <JournalSection onReaderChange={setIsJournalOpen} />

          <ContactSection nameInputRef={nameInputRef} />
        </main>

        <Footer onNavigateSection={handleNavigateSection} />

        <CaseStudyModal
          projects={projects}
          project={selectedProject}
          onSelectProject={setSelectedProjectSlug}
          onClose={() => setSelectedProjectSlug(null)}
        />
      </div>
    </MotionConfig>
  );
}
