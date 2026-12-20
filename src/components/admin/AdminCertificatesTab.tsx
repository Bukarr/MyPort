import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  Check,
  ExternalLink,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  CERTIFICATE_KINDS,
  type CertificateItem,
} from '../../data/portfolioData';
import {
  createAdminCertificate,
  deleteAdminCertificate,
  reorderAdminCertificates,
  updateAdminCertificate,
} from '../../utils/cmsStorage';
import {
  mergeItemOnCreate,
  mergeItemOnUpdate,
  removeItemById,
  reorderListItems,
  validateCertificateFormInput,
  type CertificateFormErrors,
} from '../../utils/cmsValidation';
import { formatFileSize } from '../../utils/designValidation';
import {
  optimizeDesignImage,
  type OptimizedImageResult,
} from '../../utils/imageOptimizer';

interface AdminCertificatesTabProps {
  items: CertificateItem[];
  onItemsChange: (next: CertificateItem[]) => void;
  onNotify: (notice: { type: 'success' | 'error'; message: string }) => void;
}

type ViewMode = 'list' | 'create' | 'edit';

export function AdminCertificatesTab({
  items,
  onItemsChange,
  onNotify,
}: AdminCertificatesTabProps) {
  const [mode, setMode] = useState<ViewMode>('list');
  const [editingCert, setEditingCert] = useState<CertificateItem | null>(null);

  const [title, setTitle] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [kind, setKind] = useState<string>(CERTIFICATE_KINDS[0]);
  const [detail, setDetail] = useState('');
  const [credentialUrl, setCredentialUrl] = useState('');
  const [published, setPublished] = useState(true);
  const [optimizedImage, setOptimizedImage] =
    useState<OptimizedImageResult | null>(null);

  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [formErrors, setFormErrors] = useState<CertificateFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = (cert: CertificateItem | null) => {
    if (cert) {
      setTitle(cert.title);
      setIssuer(cert.issuer);
      setIssueDate(cert.issueDate);
      setKind(cert.kind || CERTIFICATE_KINDS[0]);
      setDetail(cert.detail);
      setCredentialUrl(cert.credentialUrl || '');
      setPublished(cert.published !== false);
    } else {
      setTitle('');
      setIssuer('');
      setIssueDate('');
      setKind(CERTIFICATE_KINDS[0]);
      setDetail('');
      setCredentialUrl('');
      setPublished(true);
    }
    setOptimizedImage(null);
    setFormErrors({});
    setSubmitError(null);
    setIsOptimizing(false);
    setIsDraggingFile(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const openCreate = () => {
    setMode('create');
    setEditingCert(null);
    resetForm(null);
  };

  const openEdit = (cert: CertificateItem) => {
    setMode('edit');
    setEditingCert(cert);
    resetForm(cert);
  };

  const handleCancelForm = () => {
    setMode('list');
    setEditingCert(null);
    resetForm(null);
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setFormErrors((prev) => ({ ...prev, image: undefined }));
    setSubmitError(null);
    setIsOptimizing(true);

    try {
      const optimized = await optimizeDesignImage(file);
      setOptimizedImage(optimized);
    } catch (error) {
      setFormErrors((prev) => ({
        ...prev,
        image:
          error instanceof Error
            ? error.message
            : 'Unable to process the selected certificate image.',
      }));
      setOptimizedImage(null);
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFileSelected(event.target.files?.[0]);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDraggingFile(false);
    void handleFileSelected(event.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isOptimizing || isSaving) return;

    const hasImage = Boolean(
      optimizedImage?.dataUrl || (mode === 'edit' && editingCert?.imageUrl)
    );
    const validation = validateCertificateFormInput({
      title,
      issuer,
      issueDate,
      kind,
      detail,
      credentialUrl,
      hasImage,
    });

    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    setFormErrors({});
    setSubmitError(null);
    setIsSaving(true);

    try {
      if (mode === 'create') {
        const created = await createAdminCertificate({
          title: title.trim(),
          issuer: issuer.trim(),
          issueDate: issueDate.trim(),
          kind: kind.trim(),
          detail: detail.trim(),
          credentialUrl: credentialUrl.trim() || undefined,
          format: optimizedImage?.formatLabel,
          imageDataUrl: optimizedImage?.dataUrl,
          width: optimizedImage?.width,
          height: optimizedImage?.height,
          byteSize: optimizedImage?.byteSize,
          published,
        });
        onItemsChange(mergeItemOnCreate(items, created));
        onNotify({
          type: 'success',
          message:
            created.published === false
              ? `Saved certificate "${created.title}" as a draft.`
              : `Published certificate "${created.title}".`,
        });
        handleCancelForm();
      } else if (mode === 'edit' && editingCert) {
        const updated = await updateAdminCertificate(editingCert.id, {
          title: title.trim(),
          issuer: issuer.trim(),
          issueDate: issueDate.trim(),
          kind: kind.trim(),
          detail: detail.trim(),
          credentialUrl: credentialUrl.trim() || undefined,
          format: optimizedImage?.formatLabel ?? editingCert.format,
          imageDataUrl: optimizedImage?.dataUrl,
          width: optimizedImage?.width ?? editingCert.width,
          height: optimizedImage?.height ?? editingCert.height,
          byteSize: optimizedImage?.byteSize ?? editingCert.byteSize,
          published,
        });
        onItemsChange(mergeItemOnUpdate(items, updated));
        onNotify({
          type: 'success',
          message:
            updated.published === false
              ? `Updated certificate "${updated.title}" (Draft).`
              : `Updated certificate "${updated.title}".`,
        });
        handleCancelForm();
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to save certificate.';
      setSubmitError(msg);
      onNotify({ type: 'error', message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async (cert: CertificateItem) => {
    setDeletingId(cert.id);
    try {
      await deleteAdminCertificate(cert.id);
      onItemsChange(removeItemById(items, cert.id));
      setConfirmDeleteId(null);
      onNotify({
        type: 'success',
        message: `Deleted certificate "${cert.title}".`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to delete certificate.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const reordered = reorderListItems(items, index, direction);
    if (reordered === items) return;
    onItemsChange(reordered);
    try {
      const saved = await reorderAdminCertificates(
        reordered.map((item) => item.id)
      );
      onItemsChange(saved);
      onNotify({ type: 'success', message: 'Certificate order updated.' });
    } catch (err) {
      onItemsChange(items);
      onNotify({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to reorder certificates.',
      });
    }
  };

  const previewImageUrl =
    optimizedImage?.dataUrl || (mode === 'edit' ? editingCert?.imageUrl : '');
  const previewTitle = title.trim() || 'Certificate Title';
  const previewIssuer = issuer.trim() || 'Issuing Organization';
  const previewDate = issueDate.trim() || '2026';
  const previewDetail =
    detail.trim() ||
    'Brief summary of the credential, training scope, or institutional recognition.';

  if (mode !== 'list') {
    return (
      <div className="rounded-xl border border-hairline bg-surface p-6 md:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-hairline pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCancelForm}
              disabled={isSaving}
              aria-label="Back to certificates list"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div>
              <p className="font-mono text-[11px] text-accent">
                Certificates CMS
              </p>
              <h2 className="font-display text-lg font-semibold text-ink">
                {mode === 'create'
                  ? 'Add Certificate or Credential'
                  : `Edit: ${editingCert?.title}`}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancelForm}
            disabled={isSaving}
            aria-label="Cancel certificate form"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12"
        >
          <div className="space-y-5 lg:col-span-7">
            {submitError && (
              <div
                role="alert"
                className="rounded-lg border border-danger/50 bg-danger/10 px-4 py-3 text-xs text-ink"
              >
                {submitError}
              </div>
            )}

            <div>
              <span className="block font-mono text-xs text-ink-secondary">
                {mode === 'edit'
                  ? 'Certificate Image (Optional Replacement)'
                  : 'Certificate Image (PNG, JPG, JPEG, WebP)'}
              </span>
              <label
                htmlFor="admin-cert-file-input"
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={handleDrop}
                className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-6 text-center transition-colors ${
                  isDraggingFile
                    ? 'border-accent bg-elevated'
                    : 'border-hairline bg-canvas hover:border-accent/70'
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="admin-cert-file-input"
                  data-testid="admin-cert-file-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                {isOptimizing ? (
                  <div className="flex items-center gap-2 text-xs text-ink-secondary">
                    <Loader2
                      className="h-4 w-4 animate-spin text-accent"
                      aria-hidden="true"
                    />
                    <span>Optimizing certificate image...</span>
                  </div>
                ) : (
                  <>
                    <Upload
                      className="h-5 w-5 text-accent"
                      aria-hidden="true"
                    />
                    <p className="mt-2.5 text-xs font-medium text-ink">
                      {optimizedImage
                        ? 'Click or drop to replace certificate image'
                        : mode === 'edit'
                          ? 'Click or drop to upload a replacement image'
                          : 'Click to upload certificate scan or image'}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-ink-muted">
                      PNG, JPG, JPEG, or WebP · Max 15 MB raw
                    </p>
                  </>
                )}
              </label>

              {optimizedImage && (
                <p className="mt-2 font-mono text-[11px] text-accent">
                  Ready: {optimizedImage.formatLabel} ·{' '}
                  {formatFileSize(optimizedImage.byteSize)}
                </p>
              )}
              {formErrors.image && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {formErrors.image}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-cert-title"
                className="block font-mono text-xs text-ink-secondary"
              >
                Certificate Title
              </label>
              <input
                id="admin-cert-title"
                data-testid="admin-cert-title"
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFormErrors((prev) => ({ ...prev, title: undefined }));
                }}
                placeholder="e.g. Huawei HCIA — Cloud Computing"
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {formErrors.title && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {formErrors.title}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-cert-issuer"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Issuing Organization
                </label>
                <input
                  id="admin-cert-issuer"
                  data-testid="admin-cert-issuer"
                  type="text"
                  maxLength={120}
                  value={issuer}
                  onChange={(e) => {
                    setIssuer(e.target.value);
                    setFormErrors((prev) => ({ ...prev, issuer: undefined }));
                  }}
                  placeholder="e.g. Huawei ICT Academy"
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                {formErrors.issuer && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {formErrors.issuer}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="admin-cert-date"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Issue Date / Period
                </label>
                <input
                  id="admin-cert-date"
                  data-testid="admin-cert-date"
                  type="text"
                  maxLength={48}
                  value={issueDate}
                  onChange={(e) => {
                    setIssueDate(e.target.value);
                    setFormErrors((prev) => ({
                      ...prev,
                      issueDate: undefined,
                    }));
                  }}
                  placeholder="e.g. Nov 2025"
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                {formErrors.issueDate && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {formErrors.issueDate}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-cert-kind"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Credential Type
                </label>
                <select
                  id="admin-cert-kind"
                  data-testid="admin-cert-kind"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {CERTIFICATE_KINDS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-cert-url"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Verification URL (Optional)
                </label>
                <input
                  id="admin-cert-url"
                  data-testid="admin-cert-url"
                  type="url"
                  value={credentialUrl}
                  onChange={(e) => {
                    setCredentialUrl(e.target.value);
                    setFormErrors((prev) => ({
                      ...prev,
                      credentialUrl: undefined,
                    }));
                  }}
                  placeholder="https://..."
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                {formErrors.credentialUrl && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {formErrors.credentialUrl}
                  </p>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="admin-cert-detail"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Description
                </label>
                <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                  {detail.length} / 500
                </span>
              </div>
              <textarea
                id="admin-cert-detail"
                data-testid="admin-cert-detail"
                rows={3}
                maxLength={500}
                value={detail}
                onChange={(e) => {
                  setDetail(e.target.value);
                  setFormErrors((prev) => ({ ...prev, detail: undefined }));
                }}
                placeholder="Describe what this credential validates or recognizes..."
                className="mt-2 w-full resize-none rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {formErrors.detail && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {formErrors.detail}
                </p>
              )}
            </div>

            <label
              htmlFor="admin-cert-published-toggle"
              className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-hairline bg-canvas px-4 py-3 transition-colors hover:border-accent/60"
            >
              <div>
                <p className="text-xs font-medium text-ink">
                  {published
                    ? 'Published (visible on public site)'
                    : 'Save as Draft (hidden from visitors)'}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  {published
                    ? 'Uncheck to keep this credential hidden until you are ready.'
                    : 'Drafts remain only inside your admin panel.'}
                </p>
              </div>
              <input
                id="admin-cert-published-toggle"
                data-testid="admin-cert-published-toggle"
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-[#C6A15B]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline pt-4">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleCancelForm}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-hairline bg-elevated px-4 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="admin-cert-submit"
                disabled={isSaving || isOptimizing}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-5 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Saving...</span>
                  </>
                ) : mode === 'edit' ? (
                  <span>{published ? 'Save Changes' : 'Save Draft'}</span>
                ) : (
                  <span>{published ? 'Save & Publish' : 'Save as Draft'}</span>
                )}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <p className="font-mono text-xs text-ink-secondary">
              Live Certificate Card Preview
            </p>
            <div className="mt-2 overflow-hidden rounded-xl border border-accent/75 bg-canvas">
              <div className="aspect-[16/10] w-full overflow-hidden border-b border-hairline bg-surface">
                {previewImageUrl ? (
                  <img
                    src={previewImageUrl}
                    alt={previewTitle}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                    <ImagePlus
                      className="h-7 w-7 text-ink-muted"
                      aria-hidden="true"
                    />
                    <p className="mt-2 font-mono text-[11px] text-ink-muted">
                      Certificate scan preview
                    </p>
                  </div>
                )}
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3 font-mono text-xs">
                  <span className="text-accent">{kind}</span>
                  <span className="text-ink-muted">{previewDate}</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-ink">
                  {previewTitle}
                </h3>
                <p className="mt-1 font-mono text-xs text-ink-secondary">
                  {previewIssuer}
                </p>
                <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
                  {previewDetail}
                </p>
                {credentialUrl.trim() && (
                  <p className="mt-4 inline-flex items-center gap-1 font-mono text-xs text-accent">
                    <span>Verify Credential</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </p>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-hairline bg-surface p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <p className="font-mono text-xs text-accent">
            Certificates &amp; Credentials
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Credentials ({items.length})
            {items.some((item) => item.published === false) && (
              <span className="ml-2 font-mono text-xs font-normal text-ink-muted">
                · {items.filter((item) => item.published === false).length} Draft
              </span>
            )}
          </h2>
        </div>

        <button
          type="button"
          data-testid="admin-add-cert-button"
          onClick={openCreate}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Certificate</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div
          data-testid="admin-certs-empty"
          className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-canvas px-6 py-14 text-center"
        >
          <Award className="h-7 w-7 text-accent" aria-hidden="true" />
          <h3 className="mt-4 font-display text-base font-semibold text-ink">
            No certificates uploaded yet
          </h3>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-ink-secondary">
            Upload images of your verified technical certificates, hackathon
            awards, and institutional recognition.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload First Certificate</span>
          </button>
        </div>
      ) : (
        <ul className="mt-6 space-y-3" data-testid="admin-certs-list">
          {items.map((cert, idx) => {
            const isConfirming = confirmDeleteId === cert.id;
            const isDeleting = deletingId === cert.id;
            return (
              <li
                key={cert.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-hairline bg-canvas p-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-4">
                  <img
                    src={cert.imageUrl}
                    alt={cert.imageAlt}
                    className="h-16 w-24 shrink-0 rounded-lg border border-hairline bg-surface object-cover"
                  />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-1 font-mono text-[11px] text-accent">
                      <span>{cert.kind}</span>
                      <span className="text-ink-muted">· {cert.issueDate}</span>
                      {cert.published === false && (
                        <span
                          data-testid={`admin-draft-badge-cert-${cert.id}`}
                          className="ml-1 inline-flex items-center rounded border border-hairline bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary"
                        >
                          Draft
                        </span>
                      )}
                    </p>
                    <h3 className="mt-1 truncate font-display text-sm font-semibold text-ink">
                      {cert.title}
                    </h3>
                    <p className="mt-0.5 font-mono text-xs text-ink-secondary">
                      {cert.issuer}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        disabled={isDeleting}
                        data-testid={`admin-confirm-delete-cert-${cert.id}`}
                        onClick={() => void handleConfirmDelete(cert)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/60 bg-danger/15 px-3 text-xs font-medium text-ink transition-colors hover:bg-danger/25 cursor-pointer disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Confirm Delete</span>
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex h-9 items-center rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      {items.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            data-testid={`admin-move-up-cert-${cert.id}`}
                            aria-label={`Move ${cert.title} up`}
                            onClick={() => void handleMove(idx, -1)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:border-accent cursor-pointer disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            data-testid={`admin-move-down-cert-${cert.id}`}
                            aria-label={`Move ${cert.title} down`}
                            onClick={() => void handleMove(idx, 1)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:border-accent cursor-pointer disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label={`Edit ${cert.title}`}
                        onClick={() => openEdit(cert)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${cert.title}`}
                        onClick={() => setConfirmDeleteId(cert.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-danger/60 hover:text-ink cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
