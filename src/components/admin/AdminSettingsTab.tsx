import {
  Check,
  Cloud,
  Download,
  FileJson,
  FileText,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import type {
  CustomCvItem,
  PortfolioBackupSnapshot,
} from '../../data/portfolioData';
import {
  deleteAdminCustomCv,
  exportFullPortfolioBackup,
  importFullPortfolioBackup,
  saveAdminCustomCv,
} from '../../utils/cmsStorage';
import {
  MAX_CV_BYTES,
  validatePortfolioBackupSnapshot,
} from '../../utils/cmsValidation';
import { downloadBukarrCv, downloadCustomCv } from '../../utils/cvPdf';
import { formatFileSize } from '../../utils/designValidation';

interface AdminSettingsTabProps {
  adminEmail: string;
  counts: {
    designs: number;
    certificates: number;
    projects: number;
    journal: number;
    hasDisplayPicture: boolean;
  };
  customCv: CustomCvItem | null;
  onCustomCvChange: (next: CustomCvItem | null) => void;
  onBackupImported: (snapshot: PortfolioBackupSnapshot) => void;
  onNotify: (notice: { type: 'success' | 'error'; message: string }) => void;
}

function triggerJsonDownload(data: PortfolioBackupSnapshot, fileName: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1500);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read uploaded file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read uploaded file.'));
    reader.readAsDataURL(file);
  });
}

export function AdminSettingsTab({
  adminEmail,
  counts,
  customCv,
  onCustomCvChange,
  onBackupImported,
  onNotify,
}: AdminSettingsTabProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [pendingBackup, setPendingBackup] =
    useState<PortfolioBackupSnapshot | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const [isSavingCv, setIsSavingCv] = useState(false);
  const [cvError, setCvError] = useState<string | null>(null);
  const [confirmRemoveCv, setConfirmRemoveCv] = useState(false);
  const cvInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = async (fileName: string, label: string) => {
    setIsExporting(true);
    try {
      const snapshot = await exportFullPortfolioBackup();
      triggerJsonDownload(snapshot, fileName);
      onNotify({
        type: 'success',
        message: `Downloaded ${label} (${fileName}).`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to export backup.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleBackupFileSelected = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    setImportError(null);
    setPendingBackup(null);
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const validated = validatePortfolioBackupSnapshot(parsed);
      if (!validated.valid) {
        setImportError(validated.error);
        return;
      }
      setImportFileName(file.name);
      setPendingBackup(validated.snapshot);
    } catch {
      setImportError(
        'Could not parse that file. Please select a valid portfolio JSON backup.'
      );
    } finally {
      if (backupInputRef.current) {
        backupInputRef.current.value = '';
      }
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingBackup || isImporting) return;
    setIsImporting(true);
    setImportError(null);
    try {
      const restored = await importFullPortfolioBackup(pendingBackup);
      onBackupImported(restored);
      setPendingBackup(null);
      setImportFileName('');
      onNotify({
        type: 'success',
        message: 'Portfolio backup synced permanently to Firebase Firestore.',
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to restore backup.';
      setImportError(msg);
      onNotify({ type: 'error', message: msg });
    } finally {
      setIsImporting(false);
    }
  };

  const handleCvFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setCvError(null);
    setConfirmRemoveCv(false);
    if (!file) return;

    const isPdfMime = file.type === 'application/pdf';
    const isPdfName = /\.pdf$/i.test(file.name);
    if (!isPdfMime && !isPdfName) {
      setCvError('Please choose a PDF file (.pdf).');
      if (cvInputRef.current) cvInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_CV_BYTES) {
      setCvError(
        `PDF is too large (${formatFileSize(file.size)}). Maximum size is 4 MB.`
      );
      if (cvInputRef.current) cvInputRef.current.value = '';
      return;
    }

    setIsSavingCv(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const saved = await saveAdminCustomCv({
        fileName: file.name,
        dataUrl,
        byteSize: file.size,
      });
      onCustomCvChange(saved);
      onNotify({
        type: 'success',
        message: `Uploaded custom CV "${saved.fileName}" to cloud storage.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to save custom CV PDF.';
      setCvError(msg);
      onNotify({ type: 'error', message: msg });
    } finally {
      setIsSavingCv(false);
      if (cvInputRef.current) {
        cvInputRef.current.value = '';
      }
    }
  };

  const handleConfirmRemoveCv = async () => {
    setIsSavingCv(true);
    try {
      await deleteAdminCustomCv();
      onCustomCvChange(null);
      setConfirmRemoveCv(false);
      onNotify({
        type: 'success',
        message:
          'Removed custom PDF CV from the cloud. Visitors now receive the auto-generated CV.',
      });
    } catch (err) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to remove custom CV.',
      });
    } finally {
      setIsSavingCv(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-settings-panel">
      {/* Cloud Sync & Portable Backup */}
      <section className="rounded-xl border border-hairline bg-surface p-6 md:p-8">
        <div className="border-b border-hairline pb-5">
          <p className="font-mono text-xs text-accent">
            Firebase Cloud &amp; Backups
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Export, Restore &amp; Cloud Sync
          </h2>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink-secondary">
            Every edit and upload you save is stored permanently in Firebase
            Firestore and appears across all browsers and devices immediately.
            Use JSON backups anytime for portable copies or recovery.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Designs', value: counts.designs },
            { label: 'Certificates', value: counts.certificates },
            { label: 'Projects', value: counts.projects },
            { label: 'Journal', value: counts.journal },
            {
              label: 'Display Pic',
              value: counts.hasDisplayPicture ? 'Custom' : 'Default',
            },
            { label: 'CV File', value: customCv ? 'Custom PDF' : 'Auto PDF' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-hairline bg-canvas px-3.5 py-3"
            >
              <p className="font-mono text-[10px] uppercase tracking-wide text-ink-muted">
                {stat.label}
              </p>
              <p className="mt-1 font-display text-sm font-semibold text-ink">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isExporting}
            data-testid="admin-export-backup-button"
            onClick={() =>
              void handleExport('bukarr-portfolio-backup.json', 'JSON backup')
            }
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer disabled:opacity-60"
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Download Full Backup (.json)</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            data-testid="admin-export-snapshot-button"
            onClick={() =>
              void handleExport('portfolio-snapshot.json', 'static snapshot')
            }
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer disabled:opacity-60"
          >
            <FileJson className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Export portfolio-snapshot.json</span>
          </button>

          <label
            htmlFor="admin-import-backup-input"
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-accent bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-accent hover:text-accent-ink"
          >
            <input
              ref={backupInputRef}
              id="admin-import-backup-input"
              data-testid="admin-import-backup-input"
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleBackupFileSelected(e)}
              className="sr-only"
            />
            <Upload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Import Backup to Cloud</span>
          </label>
        </div>

        {importError && (
          <p role="alert" className="mt-4 text-xs text-danger">
            {importError}
          </p>
        )}

        {pendingBackup && (
          <div
            data-testid="admin-import-preview"
            className="mt-5 rounded-xl border border-accent/70 bg-canvas p-5"
          >
            <p className="font-mono text-[11px] text-accent">
              Ready to Import into Firebase
            </p>
            <p className="mt-1 text-sm font-medium text-ink">
              {importFileName}
            </p>
            <p className="mt-1.5 text-xs text-ink-secondary">
              Contains {pendingBackup.designs.length} design
              {pendingBackup.designs.length === 1 ? '' : 's'},{' '}
              {pendingBackup.certificates.length} certificate
              {pendingBackup.certificates.length === 1 ? '' : 's'},{' '}
              {pendingBackup.projects.length} project
              {pendingBackup.projects.length === 1 ? '' : 's'},{' '}
              {pendingBackup.journal.length} journal note
              {pendingBackup.journal.length === 1 ? '' : 's'}
              {pendingBackup.displayPicture ? ', custom Display Picture' : ''}
              {pendingBackup.customCv ? ', custom PDF CV' : ''}. Importing writes
              these records to Firestore so every browser sees them immediately.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isImporting}
                data-testid="admin-confirm-import-button"
                onClick={() => void handleConfirmImport()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer disabled:opacity-60"
              >
                {isImporting ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Sync Backup to Cloud</span>
              </button>
              <button
                type="button"
                disabled={isImporting}
                onClick={() => {
                  setPendingBackup(null);
                  setImportFileName('');
                }}
                className="inline-flex min-h-[38px] items-center rounded-lg border border-hairline bg-surface px-4 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Custom PDF CV Upload */}
        <section className="rounded-xl border border-hairline bg-surface p-6 md:p-8">
          <div className="border-b border-hairline pb-5">
            <p className="font-mono text-xs text-accent">Resume / CV</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">
              Downloadable CV Document
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
              Upload your designed PDF CV (max 4 MB). Stored in Firestore chunks
              so visitors on any browser download your latest CV automatically.
            </p>
          </div>

          <div className="mt-5 rounded-xl border border-hairline bg-canvas p-4">
            <div className="flex items-start gap-3">
              <FileText
                className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-semibold text-ink">
                  {customCv ? customCv.fileName : 'Auto-Generated Editorial PDF'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                  {customCv
                    ? `Custom PDF · ${formatFileSize(customCv.byteSize)}`
                    : 'Generated dynamically from your live portfolio profile'}
                </p>
              </div>
            </div>
          </div>

          {cvError && (
            <p role="alert" className="mt-3 text-xs text-danger">
              {cvError}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="admin-cv-file-input"
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink ${
                isSavingCv ? 'pointer-events-none opacity-60' : ''
              }`}
            >
              <input
                ref={cvInputRef}
                id="admin-cv-file-input"
                data-testid="admin-cv-file-input"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => void handleCvFileSelected(e)}
                className="sr-only"
              />
              {isSavingCv ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{customCv ? 'Replace PDF CV' : 'Upload PDF CV'}</span>
            </label>

            <button
              type="button"
              onClick={() =>
                customCv ? downloadCustomCv(customCv) : downloadBukarrCv()
              }
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Preview Download</span>
            </button>

            {customCv &&
              (confirmRemoveCv ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSavingCv}
                    onClick={() => void handleConfirmRemoveCv()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-danger/60 bg-danger/15 px-3 text-xs font-medium text-ink cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Confirm Reset</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSavingCv}
                    onClick={() => setConfirmRemoveCv(false)}
                    className="inline-flex min-h-[40px] items-center rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink-secondary cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmRemoveCv(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-3.5 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-danger/60 hover:text-ink cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset to Auto PDF</span>
                </button>
              ))}
          </div>
        </section>

        {/* Cloud Authentication Status */}
        <section className="rounded-xl border border-hairline bg-surface p-6 md:p-8">
          <div className="border-b border-hairline pb-5">
            <p className="font-mono text-xs text-accent">Studio Security</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">
              Google Authentication &amp; Sync
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
              Your admin studio is protected by verified Google Sign-In and
              Firestore security rules—no separate browser password is needed.
            </p>
          </div>

          <div className="mt-5 space-y-3">
            <div className="rounded-xl border border-hairline bg-canvas p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-semibold text-ink">
                    {adminEmail}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                    Verified Google admin account
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-hairline bg-canvas p-4">
              <div className="flex items-start gap-3">
                <Cloud
                  className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-semibold text-ink">
                    Live Firestore Persistence
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                    Published updates appear across every browser and device
                    without exporting snapshots or redeploying. Drafts stay
                    hidden from public visitors.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
