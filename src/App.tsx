import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AdminDashboard } from './components/AdminDashboard';
import { CaseStudyModal } from './components/CaseStudyModal';
import { CertificationsSection } from './components/CertificationsSection';
import { ContactSection } from './components/ContactSection';
import { ExperienceSection } from './components/ExperienceSection';
import { Footer } from './components/Footer';
import { GraphicDesignSection } from './components/GraphicDesignSection';
import { HeroSection } from './components/HeroSection';
import { JournalArticlePage } from './components/JournalArticlePage';
import { JournalSection } from './components/JournalSection';
import { Navbar } from './components/Navbar';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { SelectedProjectsSection } from './components/SelectedProjectsSection';
import type {
  CertificateItem,
  CustomCvItem,
  DisplayPictureItem,
  EditableProfileContent,
  GraphicDesignPiece,
  JournalEntry,
  TechProjectItem,
} from './data/portfolioData';
import { usePortfolioMotion } from './hooks/usePortfolioMotion';
import {
  fetchCertificates,
  fetchCustomCv,
  fetchDesigns,
  fetchDisplayPicture,
  fetchJournalEntries,
  fetchProfileContent,
  fetchProjects,
  hasCustomDisplayPictureHint,
  readCachedDisplayPicture,
  readCachedProfileContent,
} from './utils/cmsStorage';
import {
  buildJournalShareUrl,
  decodeJournalFromHash,
  extractJournalSlugFromPath,
  extractShareParams,
  filterPublishedItems,
} from './utils/cmsValidation';
import { downloadBukarrCv, downloadCustomCv } from './utils/cvPdf';
import { getJournalEntryBySlug, getProjectBySlug } from './utils/portfolio';
import { applyRouteSeoMeta, DEFAULT_SITE_TITLE } from './utils/seo';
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
  const [locationHash, setLocationHash] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.hash : ''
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

  const [designs, setDesigns] = useState<GraphicDesignPiece[]>([]);
  const [isLoadingDesigns, setIsLoadingDesigns] = useState(true);
  const [designsError, setDesignsError] = useState<string | null>(null);
  const [initialDesignOpenId, setInitialDesignOpenId] = useState<string | null>(
    null
  );

  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [isLoadingCerts, setIsLoadingCerts] = useState(true);
  const [certsError, setCertsError] = useState<string | null>(null);

  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [isLoadingJournal, setIsLoadingJournal] = useState(true);
  const [journalError, setJournalError] = useState<string | null>(null);

  const [displayPicture, setDisplayPicture] =
    useState<DisplayPictureItem | null>(() => readCachedDisplayPicture());
  const [isLoadingDisplayPicture, setIsLoadingDisplayPicture] = useState<boolean>(
    () => !readCachedDisplayPicture() && hasCustomDisplayPictureHint()
  );
  const [customCv, setCustomCv] = useState<CustomCvItem | null>(null);
  const [profileContent, setProfileContent] = useState<EditableProfileContent>(
    () => readCachedProfileContent()
  );
  const handledShareSearchRef = useRef(false);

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
  const journalArticleSlug = extractJournalSlugFromPath(pathname);
  const isJournalArticleRoute = Boolean(journalArticleSlug);

  useEffect(() => {
    const handleLocationChange = () => {
      setPathname(window.location.pathname);
      setLocationHash(window.location.hash);
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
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

  const loadDesigns = useCallback(async () => {
    setIsLoadingDesigns(true);
    setDesignsError(null);
    try {
      const loaded = await fetchDesigns();
      setDesigns(loaded);
    } catch (err) {
      setDesignsError(
        err instanceof Error
          ? err.message
          : 'Unable to load graphic design showcase.'
      );
    } finally {
      setIsLoadingDesigns(false);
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

  const loadJournalEntries = useCallback(async () => {
    setIsLoadingJournal(true);
    setJournalError(null);
    try {
      const loaded = await fetchJournalEntries();
      setJournalEntries(loaded);
    } catch (err) {
      setJournalError(
        err instanceof Error ? err.message : 'Unable to load journal articles.'
      );
    } finally {
      setIsLoadingJournal(false);
    }
  }, []);

  const loadDisplayPicture = useCallback(async () => {
    try {
      const loaded = await fetchDisplayPicture();
      setDisplayPicture(loaded);
    } catch {
      setDisplayPicture(null);
    } finally {
      setIsLoadingDisplayPicture(false);
    }
  }, []);

  const loadCustomCv = useCallback(async () => {
    try {
      const loaded = await fetchCustomCv();
      setCustomCv(loaded);
    } catch {
      setCustomCv(null);
    }
  }, []);

  const loadProfileContent = useCallback(async () => {
    try {
      const loaded = await fetchProfileContent();
      setProfileContent(loaded);
    } catch {
      setProfileContent(readCachedProfileContent());
    }
  }, []);

  useEffect(() => {
    if (!isAdminRoute) {
      void loadProjects();
      void loadDesigns();
      void loadCertificates();
      void loadJournalEntries();
      void loadDisplayPicture();
      void loadCustomCv();
      void loadProfileContent();
    }
  }, [
    isAdminRoute,
    loadProjects,
    loadDesigns,
    loadCertificates,
    loadJournalEntries,
    loadDisplayPicture,
    loadCustomCv,
    loadProfileContent,
  ]);

  const publicProjects = useMemo(
    () => filterPublishedItems(projects),
    [projects]
  );
  const publicDesigns = useMemo(
    () => filterPublishedItems(designs),
    [designs]
  );
  const publicCertificates = useMemo(
    () => filterPublishedItems(certificates),
    [certificates]
  );
  const publicJournalEntries = useMemo(
    () => filterPublishedItems(journalEntries),
    [journalEntries]
  );

  // Open shared ?project=<slug> or ?design=<id> links automatically on load
  useEffect(() => {
    if (isAdminRoute || isJournalArticleRoute || handledShareSearchRef.current) {
      return;
    }
    if (typeof window === 'undefined') return;
    const { projectSlug, designId } = extractShareParams(window.location.search);
    if (!projectSlug && !designId) {
      handledShareSearchRef.current = true;
      return;
    }

    if (projectSlug && !isLoadingProjects) {
      const matched = getProjectBySlug(publicProjects, projectSlug);
      if (matched) {
        setSelectedProjectSlug(matched.slug);
      }
      handledShareSearchRef.current = true;
    } else if (designId && !isLoadingDesigns) {
      if (publicDesigns.some((piece) => piece.id === designId)) {
        setInitialDesignOpenId(designId);
      }
      handledShareSearchRef.current = true;
    }
  }, [
    isAdminRoute,
    isJournalArticleRoute,
    isLoadingProjects,
    isLoadingDesigns,
    publicProjects,
    publicDesigns,
  ]);

  const handleToggleTheme = () => {
    setTheme((prev) => getNextTheme(prev));
  };

  const handleReturnHome = () => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
      setPathname('/');
      setLocationHash('');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleOpenJournalArticle = (entry: JournalEntry) => {
    if (typeof window !== 'undefined') {
      const shareUrl = buildJournalShareUrl(entry);
      const parsed = new URL(shareUrl);
      const relativeTarget = `${parsed.pathname}${parsed.hash}`;
      window.history.pushState({}, '', relativeTarget);
      setPathname(parsed.pathname);
      setLocationHash(parsed.hash);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const selectedProject = getProjectBySlug(publicProjects, selectedProjectSlug);

  // Auto-hide empty dynamic sections once loaded cleanly (drafts excluded from public view)
  const showProjectsSection =
    isLoadingProjects || Boolean(projectsError) || publicProjects.length > 0;
  const showDesignsSection =
    isLoadingDesigns || Boolean(designsError) || publicDesigns.length > 0;
  const showCertsSection =
    isLoadingCerts || Boolean(certsError) || publicCertificates.length > 0;
  const showJournalSection =
    isLoadingJournal || Boolean(journalError) || publicJournalEntries.length > 0;

  const visibleSectionIds = OBSERVED_SECTIONS.filter((id) => {
    if (id === 'projects') return showProjectsSection;
    if (id === 'design') return showDesignsSection;
    if (id === 'certifications') return showCertsSection;
    if (id === 'journal') return showJournalSection;
    return true;
  });

  const isAnyOverlayOpen =
    Boolean(selectedProject) ||
    isDesignLightboxOpen ||
    isCertLightboxOpen ||
    isJournalOpen;

  const visibleSectionsKey = visibleSectionIds.join(',');

  const { scrollToTarget } = usePortfolioMotion({
    isOverlayOpen: isAnyOverlayOpen,
    disabled: isAdminRoute || isJournalArticleRoute,
    layoutKey: visibleSectionsKey,
  });

  useEffect(() => {
    if (isJournalArticleRoute) {
      return;
    }
    applyRouteSeoMeta({
      pathname,
      title: isAdminRoute ? 'Admin Studio — BUKARR' : DEFAULT_SITE_TITLE,
      ogType: isAdminRoute ? 'website' : 'profile',
      profile: isAdminRoute ? undefined : profileContent,
    });
  }, [pathname, isAdminRoute, isJournalArticleRoute, profileContent]);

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
    if (
      sectionId !== 'top' &&
      !visibleSectionIds.includes(sectionId) &&
      typeof document !== 'undefined' &&
      !document.getElementById(sectionId)
    ) {
      scrollToTarget('experience');
      return;
    }
    scrollToTarget(sectionId);
  };

  const handleContactClick = () => {
    scrollToTarget('contact');
    window.setTimeout(() => {
      nameInputRef.current?.focus({ preventScroll: true });
    }, 450);
  };

  const handleDownloadCv = () => {
    if (customCv) {
      downloadCustomCv(customCv);
      return;
    }
    downloadBukarrCv({
      projects: publicProjects,
      certifications: publicCertificates,
    });
  };

  if (isAdminRoute) {
    return (
      <MotionConfig reducedMotion="user">
        <AdminDashboard
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onReturnHome={handleReturnHome}
          onOpenJournalArticle={handleOpenJournalArticle}
          onPublicPortfolioRefresh={() => {
            void loadProjects();
            void loadDesigns();
            void loadCertificates();
            void loadJournalEntries();
            void loadDisplayPicture();
            void loadCustomCv();
            void loadProfileContent();
          }}
        />
      </MotionConfig>
    );
  }

  if (isJournalArticleRoute) {
    const sharedFromHash = decodeJournalFromHash(locationHash);
    const localMatch = getJournalEntryBySlug(
      publicJournalEntries,
      journalArticleSlug
    );
    const resolvedEntry = sharedFromHash ?? localMatch;
    const isArticleLoading = !resolvedEntry && isLoadingJournal;

    return (
      <MotionConfig reducedMotion="user">
        <JournalArticlePage
          entry={resolvedEntry}
          isLoading={isArticleLoading}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onReturnHome={handleReturnHome}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-canvas text-ink transition-colors duration-200">
        <ScrollProgressBar />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-canvas"
        >
          Skip to main content
        </a>

        <Navbar
          activeSection={activeSection}
          visibleSectionIds={visibleSectionIds}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onNavigateSection={handleNavigateSection}
          onContactClick={handleContactClick}
        />

        <main id="main-content">
          <HeroSection
            displayPicture={displayPicture}
            isDisplayPictureLoading={isLoadingDisplayPicture}
            profileContent={profileContent}
            onNavigateSection={handleNavigateSection}
            onContactClick={handleContactClick}
            onDownloadCv={handleDownloadCv}
          />

          <AboutSection
            profileContent={profileContent}
            onDownloadCv={handleDownloadCv}
          />

          {showProjectsSection && (
            <SelectedProjectsSection
              projects={publicProjects}
              isLoading={isLoadingProjects}
              error={projectsError}
              onRetry={() => void loadProjects()}
              onSelectProject={setSelectedProjectSlug}
            />
          )}

          {showDesignsSection && (
            <GraphicDesignSection
              designs={publicDesigns}
              isLoading={isLoadingDesigns}
              error={designsError}
              onRetry={() => void loadDesigns()}
              initialOpenId={initialDesignOpenId}
              onClearInitialOpenId={() => setInitialDesignOpenId(null)}
              onLightboxChange={setIsDesignLightboxOpen}
            />
          )}

          <ExperienceSection experience={profileContent.experience} />

          {showCertsSection && (
            <CertificationsSection
              certificates={publicCertificates}
              isLoading={isLoadingCerts}
              error={certsError}
              onRetry={() => void loadCertificates()}
              onLightboxChange={setIsCertLightboxOpen}
            />
          )}

          {showJournalSection && (
            <JournalSection
              entries={publicJournalEntries}
              isLoading={isLoadingJournal}
              error={journalError}
              onRetry={() => void loadJournalEntries()}
              onReaderChange={setIsJournalOpen}
              onOpenStandalone={handleOpenJournalArticle}
            />
          )}

          <ContactSection
            nameInputRef={nameInputRef}
            theme={theme}
            profileContent={profileContent}
          />
        </main>

        <Footer
          visibleSectionIds={visibleSectionIds}
          onNavigateSection={handleNavigateSection}
        />

        <CaseStudyModal
          projects={publicProjects}
          project={selectedProject}
          onSelectProject={setSelectedProjectSlug}
          onClose={() => setSelectedProjectSlug(null)}
        />
      </div>
    </MotionConfig>
  );
}
