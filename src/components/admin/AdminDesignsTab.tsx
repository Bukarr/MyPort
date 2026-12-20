import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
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
  GRAPHIC_DESIGN_CATEGORIES,
  type GraphicDesignPiece,
} from '../../data/portfolioData';
import {
  createAdminDesign,
  deleteAdminDesign,
  reorderAdminDesigns,
  updateAdminDesign,
} from '../../utils/cmsStorage';
import {
  mergeItemOnCreate,
  mergeItemOnUpdate,
  removeItemById,
  reorderListItems,
} from '../../utils/cmsValidation';
import {
  formatFileSize,
  validateDesignFormInput,
  type DesignFormErrors,
} from '../../utils/designValidation';
import {
  optimizeDesignImage,
  type OptimizedImageResult,
} from '../../utils/imageOptimizer';

interface AdminDesignsTabProps {
  items: GraphicDesignPiece[];
  onItemsChange: (next: GraphicDesignPiece[]) => void;
  onNotify: (notice: { type: 'success' | 'error'; message: string }) => void;
}

type ViewMode = 'list' | 'create' | 'edit';

export function AdminDesignsTab({
  items,
  onItemsChange,
  onNotify,
}: AdminDesignsTabProps) {
  const [mode, setMode] = useState<ViewMode>('list');
  const [editingPiece, setEditingPiece] = useState<GraphicDesignPiece | null>(
    null
  );

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryLabel, setCategoryLabel] = useState<string>(
    GRAPHIC_DESIGN_CATEGORIES[0]
  );
  const [published, setPublished] = useState(true);
  const [optimizedImage, setOptimizedImage] =
    useState<OptimizedImageResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [formErrors, setFormErrors] = useState<DesignFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = (piece: GraphicDesignPiece | null) => {
    if (piece) {
      setTitle(piece.title);
      setDescription(piece.description);
      setCategoryLabel(piece.categoryLabel || GRAPHIC_DESIGN_CATEGORIES[0]);
      setPublished(piece.published !== false);
    } else {
      setTitle('');
      setDescription('');
      setCategoryLabel(GRAPHIC_DESIGN_CATEGORIES[0]);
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
    setEditingPiece(null);
    resetForm(null);
  };

  const openEdit = (piece: GraphicDesignPiece) => {
    setMode('edit');
    setEditingPiece(piece);
    resetForm(piece);
  };

  const handleCancelForm = () => {
    setMode('list');
    setEditingPiece(null);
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
            : 'Unable to process the selected image.',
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
      optimizedImage?.dataUrl || (mode === 'edit' && editingPiece?.imageUrl)
    );
    const validation = validateDesignFormInput({
      title,
      description,
      categoryLabel,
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
        const created = await createAdminDesign({
          title: title.trim(),
          description: description.trim(),
          categoryLabel: categoryLabel.trim(),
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
              ? `Saved "${created.title}" as a draft.`
              : `Published "${created.title}" to Graphics Design.`,
        });
        handleCancelForm();
      } else if (mode === 'edit' && editingPiece) {
        const updated = await updateAdminDesign(editingPiece.id, {
          title: title.trim(),
          description: description.trim(),
          categoryLabel: categoryLabel.trim(),
          format: optimizedImage?.formatLabel ?? editingPiece.format,
          imageDataUrl: optimizedImage?.dataUrl,
          width: optimizedImage?.width ?? editingPiece.width,
          height: optimizedImage?.height ?? editingPiece.height,
          byteSize: optimizedImage?.byteSize ?? editingPiece.byteSize,
          published,
        });
        onItemsChange(mergeItemOnUpdate(items, updated));
        onNotify({
          type: 'success',
          message:
            updated.published === false
              ? `Updated "${updated.title}" (Draft).`
              : `Updated "${updated.title}".`,
        });
        handleCancelForm();
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to save design project.';
      setSubmitError(msg);
      onNotify({ type: 'error', message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async (piece: GraphicDesignPiece) => {
    setDeletingId(piece.id);
    try {
      await deleteAdminDesign(piece.id);
      onItemsChange(removeItemById(items, piece.id));
      setConfirmDeleteId(null);
      onNotify({
        type: 'success',
        message: `Deleted "${piece.title}" from Graphics Design.`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to delete design.',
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
      const saved = await reorderAdminDesigns(reordered.map((item) => item.id));
      onItemsChange(saved);
      onNotify({ type: 'success', message: 'Design order updated.' });
    } catch (err) {
      onItemsChange(items);
      onNotify({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to reorder designs.',
      });
    }
  };

  const previewImageUrl =
    optimizedImage?.dataUrl || (mode === 'edit' ? editingPiece?.imageUrl : '');
  const previewFormat =
    optimizedImage?.formatLabel ||
    (mode === 'edit' ? editingPiece?.format : undefined) ||
    'WebP';
  const previewTitle = title.trim() || 'Untitled Design Project';
  const previewDescription =
    description.trim() ||
    'Your short project description appears here in the gallery carousel.';

  if (mode !== 'list') {
    return (
      <div className="rounded-xl border border-hairline bg-surface p-6 md:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-hairline pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCancelForm}
              disabled={isSaving}
              aria-label="Back to design list"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div>
              <p className="font-mono text-[11px] text-accent">
                Graphics Design CMS
              </p>
              <h2 className="font-display text-lg font-semibold text-ink">
                {mode === 'create'
                  ? 'Add Graphic Design Project'
                  : `Edit: ${editingPiece?.title}`}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancelForm}
            disabled={isSaving}
            aria-label="Cancel editing"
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
                  ? 'Artwork Image (Optional Replacement)'
                  : 'Artwork Image'}
              </span>
              <label
                htmlFor="admin-design-file-input"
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
                  id="admin-design-file-input"
                  data-testid="admin-design-file-input"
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
                    <span>Optimizing image for web display...</span>
                  </div>
                ) : (
                  <>
                    <Upload
                      className="h-5 w-5 text-accent"
                      aria-hidden="true"
                    />
                    <p className="mt-2.5 text-xs font-medium text-ink">
                      {optimizedImage
                        ? 'Click or drop to replace selected image'
                        : mode === 'edit'
                          ? 'Click or drop to upload a replacement image'
                          : 'Click to upload or drag and drop'}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-ink-muted">
                      PNG, JPEG, or WebP · Max 15 MB raw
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
                htmlFor="admin-design-title"
                className="block font-mono text-xs text-ink-secondary"
              >
                Project Title
              </label>
              <input
                id="admin-design-title"
                data-testid="admin-design-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFormErrors((prev) => ({ ...prev, title: undefined }));
                }}
                placeholder="e.g. GDG Zaria DevFest Flyer"
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {formErrors.title && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {formErrors.title}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-design-category"
                className="block font-mono text-xs text-ink-secondary"
              >
                Category
              </label>
              <select
                id="admin-design-category"
                data-testid="admin-design-category"
                value={categoryLabel}
                onChange={(e) => setCategoryLabel(e.target.value)}
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              >
                {GRAPHIC_DESIGN_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="admin-design-description"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Short Description
                </label>
                <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                  {description.length} / 400
                </span>
              </div>
              <textarea
                id="admin-design-description"
                data-testid="admin-design-description"
                rows={3}
                maxLength={400}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setFormErrors((prev) => ({ ...prev, description: undefined }));
                }}
                placeholder="Describe the design objective, visual hierarchy, or campaign context..."
                className="mt-2 w-full resize-none rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {formErrors.description && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {formErrors.description}
                </p>
              )}
            </div>

            <label
              htmlFor="admin-design-published-toggle"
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
                    ? 'Uncheck to keep this design hidden until you are ready to show it.'
                    : 'Drafts remain only inside your admin panel.'}
                </p>
              </div>
              <input
                id="admin-design-published-toggle"
                data-testid="admin-design-published-toggle"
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
                data-testid="admin-design-submit"
                disabled={isSaving || isOptimizing}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-5 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>{published ? 'Publishing...' : 'Saving draft...'}</span>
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
              Live Carousel Card Preview
            </p>
            <div className="mt-2 overflow-hidden rounded-xl border border-accent/75 bg-canvas">
              <div className="relative aspect-[4/5] w-full overflow-hidden border-b border-hairline bg-surface">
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
                    <p className="mt-2.5 font-mono text-[11px] text-ink-muted">
                      4:5 artwork preview appears here
                    </p>
                  </div>
                )}
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
                  <span className="text-accent">01 · {categoryLabel}</span>
                  <span>{previewFormat}</span>
                </div>
                <h3 className="mt-2 font-display text-base font-semibold text-ink">
                  {previewTitle}
                </h3>
                <p className="mt-1 line-clamp-2 text-[13px] text-ink-secondary">
                  {previewDescription}
                </p>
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
          <p className="font-mono text-xs text-accent">Graphics Design</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Design Works ({items.length})
            {items.some((item) => item.published === false) && (
              <span className="ml-2 font-mono text-xs font-normal text-ink-muted">
                · {items.filter((item) => item.published === false).length} Draft
              </span>
            )}
          </h2>
        </div>

        <button
          type="button"
          data-testid="admin-add-design-button"
          onClick={openCreate}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Design Piece</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div
          data-testid="admin-designs-empty"
          className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-canvas px-6 py-14 text-center"
        >
          <ImagePlus className="h-7 w-7 text-accent" aria-hidden="true" />
          <h3 className="mt-4 font-display text-base font-semibold text-ink">
            No graphic design pieces uploaded yet
          </h3>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-ink-secondary">
            Upload your event flyers, educational posters, and editorial layouts
            to populate the public showcase carousel.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload First Design</span>
          </button>
        </div>
      ) : (
        <ul className="mt-6 space-y-3" data-testid="admin-designs-list">
          {items.map((piece, idx) => {
            const isConfirming = confirmDeleteId === piece.id;
            const isDeleting = deletingId === piece.id;
            return (
              <li
                key={piece.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-hairline bg-canvas p-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-4">
                  <img
                    src={piece.imageUrl}
                    alt={piece.imageAlt}
                    className="h-20 w-16 shrink-0 rounded-lg border border-hairline bg-surface object-cover"
                  />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-1 font-mono text-[11px] text-accent">
                      <span>
                        {String(idx + 1).padStart(2, '0')} · {piece.categoryLabel}
                      </span>
                      <span className="text-ink-muted">· {piece.format}</span>
                      {piece.published === false && (
                        <span
                          data-testid={`admin-draft-badge-design-${piece.id}`}
                          className="ml-1 inline-flex items-center rounded border border-hairline bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary"
                        >
                          Draft
                        </span>
                      )}
                    </p>
                    <h3 className="mt-1 truncate font-display text-sm font-semibold text-ink">
                      {piece.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">
                      {piece.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        disabled={isDeleting}
                        data-testid={`admin-confirm-delete-design-${piece.id}`}
                        onClick={() => void handleConfirmDelete(piece)}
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
                            data-testid={`admin-move-up-design-${piece.id}`}
                            aria-label={`Move ${piece.title} up`}
                            onClick={() => void handleMove(idx, -1)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:border-accent cursor-pointer disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            data-testid={`admin-move-down-design-${piece.id}`}
                            aria-label={`Move ${piece.title} down`}
                            onClick={() => void handleMove(idx, 1)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:border-accent cursor-pointer disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label={`Edit ${piece.title}`}
                        onClick={() => openEdit(piece)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${piece.title}`}
                        onClick={() => setConfirmDeleteId(piece.id)}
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
