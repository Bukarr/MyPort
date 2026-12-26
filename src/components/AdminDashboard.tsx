import { onAuthStateChanged } from 'firebase/auth';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  CloudUpload,
  Code2,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Moon,
  Settings,
  Sun,
  UserCog,
  UserRound,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_PROFILE_CONTENT,
  type CertificateItem,
  type CustomCvItem,
  type DisplayPictureItem,
  type EditableProfileContent,
  type GraphicDesignPiece,
  type JournalEntry,
  type PortfolioBackupSnapshot,
  type TechProjectItem,
} from '../data/portfolioData';
import { auth } from '../lib/firebase';
import {
  fetchAdminSession,
  fetchCertificates,
  fetchCustomCv,
  fetchDesigns,
  fetchDisplayPicture,
  fetchJournalEntries,
  fetchProfileContent,
  fetchProjects,
  getLocalLegacyMigrationCounts,
  logoutAdmin,
  migrateLocalBrowserDataToCloud,
  type AdminSessionState,
  type LegacyLocalCounts,
} from '../utils/cmsStorage';
import type { ThemeMode } from '../utils/theme';
import { AdminAuthGate } from './admin/AdminAuthGate';
import { AdminCertificatesTab } from './admin/AdminCertificatesTab';
import { AdminDesignsTab } from './admin/AdminDesignsTab';
import { AdminDisplayPictureTab } from './admin/AdminDisplayPictureTab';
import { AdminJournalTab } from './admin/AdminJournalTab';
import { AdminProfileTab } from './admin/AdminProfileTab';
import { AdminProjectsTab } from './admin/AdminProjectsTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';

type AdminTab =
  | 'profile'
  | 'designs'
  | 'certificates'
  | 'projects'
  | 'journal'
  | 'display-picture'
  | 'settings';

interface AdminDashboardProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onReturnHome: () => void;
  onOpenJournalArticle?: (entry: JournalEntry) => void;
  onPublicPortfolioRefresh?: () => void;
}

export function AdminDashboard({
  theme,
  onToggleTheme,
  onReturnHome,
  onOpenJournalArticle,
  onPublicPortfolioRefresh,
}: AdminDashboardProps) {
  const [session, setSession] = useState<AdminSessionState | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('designs');

  const [designs, setDesigns] = useState<GraphicDesignPiece[]>([]);
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [projects, setProjects] = useState<TechProjectItem[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [displayPicture, setDisplayPicture] =
    useState<DisplayPictureItem | null>(null);
  const [customCv, setCustomCv] = useState<CustomCvItem | null>(null);
  const [profileContent, setProfileContent] = useState<EditableProfileContent>(
    DEFAULT_PROFILE_CONTENT
  );
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [legacyCounts, setLegacyCounts] = useState<LegacyLocalCounts | null>(
    null
  );
  const [isMigratingLegacy, setIsMigratingLegacy] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadSession = useCallback(async () => {
    setSessionError(null);
    try {
      const next = await fetchAdminSession();
      setSession(next);
    } catch (err) {
      setSessionError(
        err instanceof Error ? err.message : 'Unable to check admin session.'
      );
    }
  }, []);

  const loadAllCmsData = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const [
        loadedDesigns,
        loadedCerts,
        loadedProjects,
        loadedJournal,
        loadedDisplayPicture,
        loadedCustomCv,
        loadedProfileContent,
        localMigration,
      ] = await Promise.all([
        fetchDesigns(),
        fetchCertificates(),
        fetchProjects(),
        fetchJournalEntries(),
        fetchDisplayPicture(),
        fetchCustomCv(),
        fetchProfileContent(),
        getLocalLegacyMigrationCounts(),
      ]);
      setDesigns(loadedDesigns);
      setCertificates(loadedCerts);
      setProjects(loadedProjects);
      setJournalEntries(loadedJournal);
      setDisplayPicture(loadedDisplayPicture);
      setCustomCv(loadedCustomCv);
      setProfileContent(loadedProfileContent);
      setLegacyCounts(localMigration.total > 0 ? localMigration : null);
    } catch (err) {
      setNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to load cloud CMS collections.',
      });
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  const handleMigrateLegacy = async () => {
    if (isMigratingLegacy) return;
    setIsMigratingLegacy(true);
    try {
      await migrateLocalBrowserDataToCloud();
      setLegacyCounts(null);
      await loadAllCmsData();
      onPublicPortfolioRefresh?.();
      setNotice({
        type: 'success',
        message:
          'Uploaded your previous browser-only items to Firebase Firestore permanently.',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to migrate local browser data.',
      });
    } finally {
      setIsMigratingLegacy(false);
    }
  };

  useEffect(() => {
    void loadSession();
    const unsubscribe = onAuthStateChanged(auth, () => {
      void loadSession();
    });
    return unsubscribe;
  }, [loadSession]);

  useEffect(() => {
    if (session?.authenticated) {
      void loadAllCmsData();
    }
  }, [session?.authenticated, loadAllCmsData]);

  const handleLogout = async () => {
    try {
      await logoutAdmin();
    } finally {
      setSession((prev) =>
        prev
          ? { ...prev, authenticated: false }
          : { authenticated: false, needsSetup: false, adminEmail: '' }
      );
      setNotice(null);
    }
  };

  const handleNotify = (nextNotice: {
    type: 'success' | 'error';
    message: string;
  }) => {
    setNotice(nextNotice);
    onPublicPortfolioRefresh?.();
  };

  if (!session && !sessionError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink">
        <div className="flex items-center gap-3 font-mono text-xs text-ink-secondary">
          <Loader2
            className="h-4 w-4 animate-spin text-accent"
            aria-hidden="true"
          />
          <span>Checking studio authorization...</span>
        </div>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center text-ink">
        <p className="text-sm text-ink-secondary">{sessionError}</p>
        <button
          type="button"
          onClick={() => void loadSession()}
          className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-hairline bg-surface px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-accent cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!session || !session.authenticated) {
    return (
      <AdminAuthGate
        session={
          session ?? {
            authenticated: false,
            needsSetup: false,
            adminEmail: 'Sahdheeq1001@gmail.com',
          }
        }
        onAuthenticated={(next) => setSession(next)}
        onReturnHome={onReturnHome}
      />
    );
  }

  const isLight = theme === 'light';

  return (
    <div
      className="min-h-screen bg-canvas text-ink transition-colors duration-200"
      data-testid="admin-dashboard"
    >
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-6 md:px-10">
          <div className="flex items-center gap-3">
            <img
              src={
                isLight
                  ? '/assets/brand/bukarr-logo-light.png?v=2'
                  : '/assets/brand/bukarr-logo-dark.png?v=2'
              }
              alt="BUKARR"
              width={32}
              height={32}
              className="h-8 w-8 object-contain"
            />
            <div>
              <p className="font-mono text-[11px] text-accent">
                Private CMS Studio
              </p>
              <p className="font-display text-sm font-semibold text-ink">
                {session.adminEmail}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                isLight ? 'Switch to dark theme' : 'Switch to light theme'
              }
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
            >
              {isLight ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              data-testid="admin-view-public-button"
              onClick={onReturnHome}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-accent cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">View Public Site</span>
              <span className="sm:hidden">Site</span>
            </button>

            <button
              type="button"
              data-testid="admin-logout-button"
              onClick={() => void handleLogout()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-danger/60 hover:text-ink cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-6 py-8 md:px-10 md:py-10">
        <div className="flex flex-col gap-5 border-b border-hairline pb-6">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink md:text-3xl">
              Portfolio Content Manager
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Manage your Profile &amp; Experience, Display Picture, Graphics
              Design, Certificates, Tech Projects, and Journal from one private
              workspace.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Manage portfolio section"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              role="tab"
              data-testid="admin-tab-profile"
              aria-selected={activeTab === 'profile'}
              onClick={() => setActiveTab('profile')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'profile'
                  ? 'border-accent bg-elevated text-ink'
                  : 'border-hairline bg-surface text-ink-secondary hover:border-ink-muted hover:text-ink'
              }`}
            >
              <UserCog className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Profile &amp; Bio</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="admin-tab-designs"
              aria-selected={activeTab === 'designs'}
              onClick={() => setActiveTab('designs')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'designs'
                  ? 'border-accent bg-elevated text-ink'
                  : 'border-hairline bg-surface text-ink-secondary hover:border-ink-muted hover:text-ink'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Graphics Design ({designs.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="admin-tab-certificates"
              aria-selected={activeTab === 'certificates'}
              onClick={() => setActiveTab('certificates')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'certificates'
                  ? 'border-accent bg-elevated text-ink'
                  : 'border-hairline bg-surface text-ink-secondary hover:border-ink-muted hover:text-ink'
              }`}
            >
              <Award className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Certificates ({certificates.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="admin-tab-projects"
              aria-selected={activeTab === 'projects'}
              onClick={() => setActiveTab('projects')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'projects'
                  ? 'border-accent bg-elevated text-ink'
                  : 'border-hairline bg-surface text-ink-secondary hover:border-ink-muted hover:text-ink'
              }`}
            >
              <Code2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Tech Projects ({projects.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="admin-tab-journal"
              aria-selected={activeTab === 'journal'}
              onClick={() => setActiveTab('journal')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'journal'
                  ? 'border-accent bg-elevated text-ink'
                  : 'border-hairline bg-surface text-ink-secondary hover:border-ink-muted hover:text-ink'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Journal ({journalEntries.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="admin-tab-display-picture"
              aria-selected={activeTab === 'display-picture'}
              onClick={() => setActiveTab('display-picture')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'display-picture'
                  ? 'border-accent bg-elevated text-ink'
                  : 'border-hairline bg-surface text-ink-secondary hover:border-ink-muted hover:text-ink'
              }`}
            >
              <UserRound
                className="h-3.5 w-3.5 text-accent"
                aria-hidden="true"
              />
              <span>Display Picture</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="admin-tab-settings"
              aria-selected={activeTab === 'settings'}
              onClick={() => setActiveTab('settings')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'border-accent bg-elevated text-ink'
                  : 'border-hairline bg-surface text-ink-secondary hover:border-ink-muted hover:text-ink'
              }`}
            >
              <Settings
                className="h-3.5 w-3.5 text-accent"
                aria-hidden="true"
              />
              <span>Settings &amp; Backup</span>
            </button>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            data-testid="admin-notice"
            className={`mt-6 flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-xs ${
              notice.type === 'success'
                ? 'border-accent/60 bg-surface text-ink'
                : 'border-danger/60 bg-danger/10 text-ink'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  notice.type === 'success' ? 'text-accent' : 'text-danger'
                }`}
                aria-hidden="true"
              />
              <span>{notice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:text-ink cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {legacyCounts && legacyCounts.total > 0 && (
          <div
            data-testid="admin-legacy-migration-banner"
            className="mt-6 flex flex-col gap-3 rounded-xl border border-accent/70 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <CloudUpload
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                aria-hidden="true"
              />
              <div>
                <p className="font-display text-sm font-semibold text-ink">
                  Previous browser-only data detected ({legacyCounts.total}{' '}
                  item{legacyCounts.total === 1 ? '' : 's'})
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Upload your saved items from this browser into Firebase so
                  every browser and device sees them permanently.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isMigratingLegacy}
              onClick={() => void handleMigrateLegacy()}
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer disabled:opacity-60"
            >
              {isMigratingLegacy ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isMigratingLegacy ? 'Uploading...' : 'Sync Local Data to Cloud'}
              </span>
            </button>
          </div>
        )}

        <div className="mt-6">
          {isLoadingData ? (
            <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-hairline bg-surface">
              <div className="flex items-center gap-3 font-mono text-xs text-ink-secondary">
                <Loader2
                  className="h-4 w-4 animate-spin text-accent"
                  aria-hidden="true"
                />
                <span>Loading CMS collections...</span>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'profile' && (
                <AdminProfileTab
                  current={profileContent}
                  onChange={setProfileContent}
                  onNotify={handleNotify}
                />
              )}
              {activeTab === 'designs' && (
                <AdminDesignsTab
                  items={designs}
                  onItemsChange={setDesigns}
                  onNotify={handleNotify}
                />
              )}
              {activeTab === 'certificates' && (
                <AdminCertificatesTab
                  items={certificates}
                  onItemsChange={setCertificates}
                  onNotify={handleNotify}
                />
              )}
              {activeTab === 'projects' && (
                <AdminProjectsTab
                  items={projects}
                  onItemsChange={setProjects}
                  onNotify={handleNotify}
                />
              )}
              {activeTab === 'journal' && (
                <AdminJournalTab
                  items={journalEntries}
                  onItemsChange={setJournalEntries}
                  onNotify={handleNotify}
                  onOpenArticle={onOpenJournalArticle}
                />
              )}
              {activeTab === 'display-picture' && (
                <AdminDisplayPictureTab
                  current={displayPicture}
                  onChange={setDisplayPicture}
                  onNotify={handleNotify}
                />
              )}
              {activeTab === 'settings' && (
                <AdminSettingsTab
                  adminEmail={session.adminEmail}
                  counts={{
                    designs: designs.length,
                    certificates: certificates.length,
                    projects: projects.length,
                    journal: journalEntries.length,
                    hasDisplayPicture: Boolean(displayPicture?.imageUrl),
                  }}
                  customCv={customCv}
                  onCustomCvChange={(next) => {
                    setCustomCv(next);
                    onPublicPortfolioRefresh?.();
                  }}
                  onBackupImported={(snapshot: PortfolioBackupSnapshot) => {
                    setDesigns(snapshot.designs);
                    setCertificates(snapshot.certificates);
                    setProjects(snapshot.projects);
                    setJournalEntries(snapshot.journal);
                    setDisplayPicture(snapshot.displayPicture);
                    setCustomCv(snapshot.customCv);
                    if (snapshot.profileContent) {
                      setProfileContent(snapshot.profileContent);
                    } else {
                      setProfileContent(DEFAULT_PROFILE_CONTENT);
                    }
                    onPublicPortfolioRefresh?.();
                  }}
                  onNotify={handleNotify}
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
