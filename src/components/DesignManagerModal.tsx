import {
  ArrowLeft,
  Check,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  GRAPHIC_DESIGN_CATEGORIES,
  type GraphicDesignPiece,
} from '../data/portfolioData';
import {
  createDesign,
  deleteDesign,
  updateDesign,
} from '../utils/designStorage';
import {
  formatFileSize,
  validateDesignFormInput,
  type DesignFormErrors,
} from '../utils/designValidation';
import {
  optimizeDesignImage,
  type OptimizedImageResult,
} from '../utils/imageOptimizer';

export type ManagerInitialIntent =
  | { mode: 'list' }
  | { mode: 'create' }
  | { mode: 'edit'; piece: GraphicDesignPiece };

interface DesignManagerModalProps {
  isOpen: boolean;
  initialIntent: ManagerInitialIntent;
  items: GraphicDesignPiece[];
  onClose: () => void;
  onCreated: (piece: GraphicDesignPiece) => void;
  onUpdated: (piece: GraphicDesignPiece) => void;
  onDeleted: (deletedId: string) => void;
}

type EditorMode = 'list' | 'create' | 'edit';

export function DesignManagerModal({
  isOpen,
  initialIntent,
  items,
  onClose,
  onCreated,
  onUpdated,
  onDeleted,
}: DesignManagerModalProps) {
  const [mode, setMode] = useState<EditorMode>('list');
  const [editingPiece, setEditingPiece] = useState<GraphicDesignPiece | null>(
    null
  );

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryLabel, setCategoryLabel] = useState<string>(
    GRAPHIC_DESIGN_CATEGORIES[0]
  );
  const [optimizedImage, setOptimizedImage] =
    useState<OptimizedImageResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [formErrors, setFormErrors] = useState<DesignFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [libraryError, setLibraryError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const resetFormFields = (piece: GraphicDesignPiece | null) => {
    if (piece) {
      setTitle(piece.title);
      setDescription(piece.description);
      setCategoryLabel(piece.categoryLabel || GRAPHIC_DESIGN_CATEGORIES[0]);
    } else {
      setTitle('');
      setDescription('');
      setCategoryLabel(GRAPHIC_DESIGN_CATEGORIES[0]);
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

  useEffect(() => {
    if (!isOpen) return;

    setConfirmDeleteId(null);
    setLibraryError(null);

    if (initialIntent.mode === 'create') {
      setMode('create');
      setEditingPiece(null);
      resetFormFields(null);
    } else if (initialIntent.mode === 'edit') {
      setMode('edit');
      setEditingPiece(initialIntent.piece);
      resetFormFields(initialIntent.piece);
    } else {
      setMode('list');
      setEditingPiece(null);
      resetFormFields(null);
    }
  }, [isOpen, initialIntent]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving && !deletingId) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isSaving, deletingId, onClose]);

  const openCreateView = () => {
    setMode('create');
    setEditingPiece(null);
    resetFormFields(null);
    window.setTimeout(() => titleInputRef.current?.focus(), 60);
  };

  const openEditView = (piece: GraphicDesignPiece) => {
    setMode('edit');
    setEditingPiece(piece);
    resetFormFields(piece);
    window.setTimeout(() => titleInputRef.current?.focus(), 60);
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
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to process the selected image.';
      setFormErrors((prev) => ({ ...prev, image: message }));
      setOptimizedImage(null);
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    void handleFileSelected(file);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDraggingFile(false);
    const file = event.dataTransfer.files?.[0];
    void handleFileSelected(file);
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
        const created = await createDesign({
          title: title.trim(),
          description: description.trim(),
          categoryLabel: categoryLabel.trim(),
          format: optimizedImage?.formatLabel,
          imageDataUrl: optimizedImage?.dataUrl,
          width: optimizedImage?.width,
          height: optimizedImage?.height,
          byteSize: optimizedImage?.byteSize,
        });
        onCreated(created);
        onClose();
      } else if (mode === 'edit' && editingPiece) {
        const updated = await updateDesign(
          editingPiece.id,
          {
            title: title.trim(),
            description: description.trim(),
            categoryLabel: categoryLabel.trim(),
            format: optimizedImage?.formatLabel ?? editingPiece.format,
            imageDataUrl: optimizedImage?.dataUrl,
            width: optimizedImage?.width ?? editingPiece.width,
            height: optimizedImage?.height ?? editingPiece.height,
            byteSize: optimizedImage?.byteSize ?? editingPiece.byteSize,
          },
          editingPiece
        );
        onUpdated(updated);
        onClose();
      }
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Could not save the design project. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setLibraryError(null);
    setDeletingId(id);
    try {
      await deleteDesign(id);
      setConfirmDeleteId(null);
      onDeleted(id);
    } catch (error) {
      setLibraryError(
        error instanceof Error
          ? error.message
          : 'Failed to delete the selected design project.'
      );
    } finally {
      setDeletingId(null);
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
    'Your short project description will appear here inside the carousel and preview lightbox.';
  const previewIndexLabel =
    mode === 'edit' && editingPiece
      ? String(
          Math.max(
            1,
            items.findIndex((i) => i.id === editingPiece.id) + 1
          )
        ).padStart(2, '0')
      : String(items.length + 1).padStart(2, '0');

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="design-manager-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="design-manager-title"
          data-testid="design-manager-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111A]/85 p-4 backdrop-blur-sm md:p-6"
          onClick={() => {
            if (!isSaving && !deletingId) onClose();
          }}
        >
          <motion.div
            key="design-manager-panel"
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-hairline bg-surface text-ink"
          >
            {/* Sticky Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline bg-surface/95 px-6 py-4 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                {mode !== 'list' && items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('list');
                      setEditingPiece(null);
                      resetFormFields(null);
                    }}
                    disabled={isSaving}
                    aria-label="Back to project list"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink-secondary transition-colors duration-150 hover:border-accent hover:text-ink cursor-pointer disabled:opacity-50"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <div>
                  <p className="font-mono text-[11px] tracking-wide text-accent">
                    Graphic Design Portfolio Manager
                  </p>
                  <h3
                    id="design-manager-title"
                    className="mt-0.5 font-display text-lg font-semibold tracking-[-0.015em] text-ink"
                  >
                    {mode === 'create'
                      ? 'Add Design Project'
                      : mode === 'edit'
                        ? 'Edit Design Project'
                        : `Published Projects (${items.length})`}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {mode === 'list' && (
                  <button
                    type="button"
                    data-testid="manager-add-button"
                    onClick={openCreateView}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-xs font-medium text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Project</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSaving || Boolean(deletingId)}
                  aria-label="Close design manager"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink transition-colors duration-150 hover:border-accent cursor-pointer disabled:opacity-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 md:p-7">
              {mode === 'list' ? (
                <div>
                  {libraryError && (
                    <div
                      role="alert"
                      className="mb-5 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-ink"
                    >
                      {libraryError}
                    </div>
                  )}

                  {items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-canvas px-6 py-14 text-center">
                      <ImagePlus
                        className="h-7 w-7 text-accent"
                        aria-hidden="true"
                      />
                      <h4 className="mt-4 font-display text-base font-semibold text-ink">
                        No graphic design projects uploaded yet
                      </h4>
                      <p className="mt-2 max-w-md text-xs leading-relaxed text-ink-secondary">
                        Upload your own flyers, posters, brand systems, or
                        editorial layouts directly from your device. Published
                        items appear immediately in the carousel.
                      </p>
                      <button
                        type="button"
                        data-testid="manager-empty-add-button"
                        onClick={openCreateView}
                        className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add First Project</span>
                      </button>
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {items.map((piece, idx) => {
                        const isConfirming = confirmDeleteId === piece.id;
                        const isDeletingThis = deletingId === piece.id;
                        return (
                          <li
                            key={piece.id}
                            data-testid={`manager-item-${piece.id}`}
                            className="flex flex-col justify-between gap-4 rounded-xl border border-hairline bg-canvas p-4 sm:flex-row sm:items-center"
                          >
                            <div className="flex min-w-0 items-start gap-4">
                              <img
                                src={piece.imageUrl}
                                alt={piece.imageAlt}
                                className="h-20 w-16 shrink-0 rounded-lg border border-hairline bg-surface object-cover"
                              />
                              <div className="min-w-0">
                                <p className="font-mono text-[11px] text-accent">
                                  {String(idx + 1).padStart(2, '0')} ·{' '}
                                  {piece.categoryLabel}
                                  <span className="text-ink-muted">
                                    {' '}
                                    · {piece.format}
                                  </span>
                                </p>
                                <h4 className="mt-1 truncate font-display text-sm font-semibold text-ink">
                                  {piece.title}
                                </h4>
                                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                                  {piece.description}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                              {isConfirming ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isDeletingThis}
                                    data-testid={`confirm-delete-${piece.id}`}
                                    onClick={() =>
                                      void handleConfirmDelete(piece.id)
                                    }
                                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-400/60 bg-red-500/15 px-3 text-xs font-medium text-ink transition-colors hover:bg-red-500/25 cursor-pointer disabled:opacity-50"
                                  >
                                    {isDeletingThis ? (
                                      <Loader2
                                        className="h-3.5 w-3.5 animate-spin"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <Check
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span>Confirm Delete</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeletingThis}
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="inline-flex h-9 items-center rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    data-testid={`edit-design-${piece.id}`}
                                    onClick={() => openEditView(piece)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
                                  >
                                    <Pencil
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`delete-design-${piece.id}`}
                                    aria-label={`Delete ${piece.title}`}
                                    onClick={() => setConfirmDeleteId(piece.id)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-red-400/60 hover:text-ink cursor-pointer"
                                  >
                                    <Trash2
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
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
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="grid grid-cols-1 gap-8 lg:grid-cols-12"
                >
                  {/* Left Column: Upload & Project Fields */}
                  <div className="space-y-5 lg:col-span-7">
                    {submitError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-ink"
                      >
                        {submitError}
                      </div>
                    )}

                    {/* File Upload Field */}
                    <div>
                      <span className="block font-mono text-xs text-ink-secondary">
                        {mode === 'edit'
                          ? 'Artwork Image (Optional Replacement)'
                          : 'Artwork Image'}
                      </span>
                      <label
                        htmlFor="design-image-input"
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDraggingFile(true);
                        }}
                        onDragLeave={() => setIsDraggingFile(false)}
                        onDrop={handleDrop}
                        className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-6 text-center transition-colors duration-150 ${
                          isDraggingFile
                            ? 'border-accent bg-elevated'
                            : 'border-hairline bg-canvas hover:border-accent/70'
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          id="design-image-input"
                          data-testid="design-file-input"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleFileInputChange}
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
                                  : 'Click to choose an image or drag and drop'}
                            </p>
                            <p className="mt-1 font-mono text-[11px] text-ink-muted">
                              PNG, JPEG, or WebP · Automatically optimized for
                              fast loading
                            </p>
                          </>
                        )}
                      </label>

                      {optimizedImage && (
                        <p
                          data-testid="optimization-summary"
                          className="mt-2 font-mono text-[11px] text-accent"
                        >
                          Optimized: {optimizedImage.formatLabel} ·{' '}
                          {formatFileSize(optimizedImage.byteSize)} (from{' '}
                          {formatFileSize(optimizedImage.originalByteSize)})
                        </p>
                      )}

                      {formErrors.image && (
                        <p
                          role="alert"
                          data-testid="design-image-error"
                          className="mt-1.5 text-xs text-red-400"
                        >
                          {formErrors.image}
                        </p>
                      )}
                    </div>

                    {/* Title Field */}
                    <div>
                      <label
                        htmlFor="design-title-input"
                        className="block font-mono text-xs text-ink-secondary"
                      >
                        Project Title
                      </label>
                      <input
                        ref={titleInputRef}
                        id="design-title-input"
                        data-testid="design-title-input"
                        type="text"
                        maxLength={120}
                        value={title}
                        onChange={(e) => {
                          setTitle(e.target.value);
                          setFormErrors((prev) => ({
                            ...prev,
                            title: undefined,
                          }));
                        }}
                        placeholder="e.g. GDG Zaria DevFest Flyer"
                        className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                      {formErrors.title && (
                        <p
                          role="alert"
                          data-testid="design-title-error"
                          className="mt-1.5 text-xs text-red-400"
                        >
                          {formErrors.title}
                        </p>
                      )}
                    </div>

                    {/* Category Field */}
                    <div>
                      <label
                        htmlFor="design-category-select"
                        className="block font-mono text-xs text-ink-secondary"
                      >
                        Category Label
                      </label>
                      <select
                        id="design-category-select"
                        data-testid="design-category-select"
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

                    {/* Description Field */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="design-description-input"
                          className="block font-mono text-xs text-ink-secondary"
                        >
                          Short Description
                        </label>
                        <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                          {description.length} / 400
                        </span>
                      </div>
                      <textarea
                        id="design-description-input"
                        data-testid="design-description-input"
                        rows={3}
                        maxLength={400}
                        value={description}
                        onChange={(e) => {
                          setDescription(e.target.value);
                          setFormErrors((prev) => ({
                            ...prev,
                            description: undefined,
                          }));
                        }}
                        placeholder="Describe the design objective, typography, or layout approach..."
                        className="mt-2 w-full resize-none rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                      {formErrors.description && (
                        <p
                          role="alert"
                          data-testid="design-description-error"
                          className="mt-1.5 text-xs text-red-400"
                        >
                          {formErrors.description}
                        </p>
                      )}
                    </div>

                    {/* Form Submit Controls */}
                    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline pt-4">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => {
                          if (items.length > 0) {
                            setMode('list');
                            setEditingPiece(null);
                            resetFormFields(null);
                          } else {
                            onClose();
                          }
                        }}
                        className="inline-flex min-h-[40px] items-center rounded-lg border border-hairline bg-elevated px-4 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer disabled:opacity-50"
                      >
                        {items.length > 0 ? 'Cancel' : 'Close'}
                      </button>

                      <button
                        type="submit"
                        data-testid="design-publish-button"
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
                          <span>Save Changes</span>
                        ) : (
                          <span>Save &amp; Publish</span>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Live Carousel Card Preview */}
                  <div className="lg:col-span-5">
                    <p className="font-mono text-xs text-ink-secondary">
                      Live Carousel Card Preview
                    </p>
                    <div
                      data-testid="design-live-preview"
                      className="mt-2 overflow-hidden rounded-xl border border-accent/75 bg-canvas"
                    >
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
                              4:5 image preview appears here
                            </p>
                          </div>
                        )}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B111A]/45 via-transparent to-transparent opacity-60"
                        />
                      </div>

                      <div className="p-5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
                          <span className="tabular-nums whitespace-nowrap shrink-0 text-accent">
                            {previewIndexLabel} · {categoryLabel}
                          </span>
                          <span className="truncate whitespace-nowrap">
                            {previewFormat}
                          </span>
                        </div>

                        <h4 className="mt-2.5 font-display text-base font-semibold leading-snug tracking-[-0.015em] text-ink">
                          {previewTitle}
                        </h4>

                        <p className="mt-1.5 line-clamp-2 text-[13px] font-normal leading-[1.55] text-ink-secondary">
                          {previewDescription}
                        </p>
                      </div>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
