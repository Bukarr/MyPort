import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Code2,
  Loader2,
  Pencil,
  Plus,
  Star,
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
  PROJECT_CATEGORIES,
  type TechProjectItem,
} from '../../data/portfolioData';
import {
  createAdminProject,
  deleteAdminProject,
  reorderAdminProjects,
  updateAdminProject,
} from '../../utils/cmsStorage';
import {
  mergeItemOnCreate,
  mergeItemOnUpdate,
  normalizeProjectImages,
  parseHighlightList,
  parseTagList,
  removeItemById,
  removeProjectImageById,
  reorderListItems,
  reorderProjectImages,
  setPrimaryProjectImage,
  validateProjectFormInput,
  type TechProjectFormErrors,
} from '../../utils/cmsValidation';
import { formatFileSize } from '../../utils/designValidation';
import { optimizeDesignImage } from '../../utils/imageOptimizer';
import { EditorialMediaFrame, type DiagramVariant } from '../EditorialMediaFrame';

interface AdminProjectsTabProps {
  items: TechProjectItem[];
  onItemsChange: (next: TechProjectItem[]) => void;
  onNotify: (notice: { type: 'success' | 'error'; message: string }) => void;
}

interface DraftProjectImage {
  id: string;
  previewUrl: string;
  existingUrl?: string;
  imageDataUrl?: string;
  alt: string;
  caption: string;
  width?: number;
  height?: number;
  byteSize?: number;
  format?: string;
  isPrimary: boolean;
}

type ViewMode = 'list' | 'create' | 'edit';

export function AdminProjectsTab({
  items,
  onItemsChange,
  onNotify,
}: AdminProjectsTabProps) {
  const [mode, setMode] = useState<ViewMode>('list');
  const [editingProject, setEditingProject] = useState<TechProjectItem | null>(
    null
  );

  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [categoryLabel, setCategoryLabel] = useState<string>(
    PROJECT_CATEGORIES[0]
  );
  const [role, setRole] = useState('');
  const [overview, setOverview] = useState('');
  const [architectureNote, setArchitectureNote] = useState('');
  const [technologiesRaw, setTechnologiesRaw] = useState('');
  const [highlightsRaw, setHighlightsRaw] = useState('');
  const [diagramVariant, setDiagramVariant] =
    useState<DiagramVariant>('systems-blueprint');
  const [liveUrl, setLiveUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [published, setPublished] = useState(true);
  const [draftImages, setDraftImages] = useState<DraftProjectImage[]>([]);

  const [isOptimizing, setIsOptimizing] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [formErrors, setFormErrors] = useState<TechProjectFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = (project: TechProjectItem | null) => {
    if (project) {
      setTitle(project.title);
      setTagline(project.tagline);
      setCategoryLabel(project.categoryLabel || PROJECT_CATEGORIES[0]);
      setRole(project.role);
      setOverview(project.overview);
      setArchitectureNote(project.architectureNote || '');
      setTechnologiesRaw(project.technologies.join(', '));
      setHighlightsRaw(project.highlights.join('\n'));
      setDiagramVariant(project.diagramVariant || 'systems-blueprint');
      setLiveUrl(project.liveUrl || '');
      setRepoUrl(project.repoUrl || '');
      setPublished(project.published !== false);
      setDraftImages(
        normalizeProjectImages(
          project.images.map((img) => ({
            id: img.id,
            previewUrl: img.imageUrl,
            existingUrl: img.imageUrl,
            alt: img.alt,
            caption: img.caption || '',
            width: img.width,
            height: img.height,
            byteSize: img.byteSize,
            format: img.format,
            isPrimary: img.isPrimary,
          }))
        )
      );
    } else {
      setTitle('');
      setTagline('');
      setCategoryLabel(PROJECT_CATEGORIES[0]);
      setRole('Full-Stack Developer');
      setOverview('');
      setArchitectureNote('');
      setTechnologiesRaw('');
      setHighlightsRaw('');
      setDiagramVariant('systems-blueprint');
      setLiveUrl('');
      setRepoUrl('');
      setPublished(true);
      setDraftImages([]);
    }
    setImageError(null);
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
    setEditingProject(null);
    resetForm(null);
  };

  const openEdit = (project: TechProjectItem) => {
    setMode('edit');
    setEditingProject(project);
    resetForm(project);
  };

  const handleCancelForm = () => {
    setMode('list');
    setEditingProject(null);
    resetForm(null);
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    if (draftImages.length + files.length > 10) {
      setImageError('You can attach up to 10 screenshots per project.');
      return;
    }

    setImageError(null);
    setIsOptimizing(true);

    try {
      const additions: DraftProjectImage[] = [];
      for (const file of files) {
        const optimized = await optimizeDesignImage(file);
        const draftId = `draft-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 7)}`;
        additions.push({
          id: draftId,
          previewUrl: optimized.dataUrl,
          imageDataUrl: optimized.dataUrl,
          alt: `${title.trim() || 'Project'} screenshot`,
          caption: '',
          width: optimized.width,
          height: optimized.height,
          byteSize: optimized.byteSize,
          format: optimized.formatLabel,
          isPrimary: draftImages.length === 0 && additions.length === 0,
        });
      }

      setDraftImages((prev) => normalizeProjectImages([...prev, ...additions]));
    } catch (error) {
      setImageError(
        error instanceof Error
          ? error.message
          : 'Unable to process one of the selected screenshots.'
      );
    } finally {
      setIsOptimizing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFilesSelected(event.target.files);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDraggingFile(false);
    void handleFilesSelected(event.dataTransfer.files);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isOptimizing || isSaving) return;

    const validation = validateProjectFormInput({
      title,
      tagline,
      categoryLabel,
      role,
      overview,
      architectureNote,
      liveUrl,
      repoUrl,
    });

    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    setFormErrors({});
    setSubmitError(null);
    setIsSaving(true);

    const payload = {
      title: title.trim(),
      tagline: tagline.trim(),
      categoryLabel: categoryLabel.trim(),
      role: role.trim(),
      overview: overview.trim(),
      architectureNote: architectureNote.trim() || undefined,
      technologies: parseTagList(technologiesRaw),
      highlights: parseHighlightList(highlightsRaw),
      diagramVariant,
      liveUrl: liveUrl.trim() || undefined,
      repoUrl: repoUrl.trim() || undefined,
      published,
      images: normalizeProjectImages(draftImages).map((img, idx) => ({
        id: img.id,
        existingUrl: img.existingUrl,
        imageDataUrl: img.imageDataUrl,
        alt: img.alt.trim() || `${title.trim()} screenshot ${idx + 1}`,
        caption: img.caption.trim() || undefined,
        width: img.width,
        height: img.height,
        byteSize: img.byteSize,
        format: img.format,
        isPrimary: img.isPrimary,
      })),
    };

    try {
      if (mode === 'create') {
        const created = await createAdminProject(payload);
        onItemsChange(mergeItemOnCreate(items, created));
        onNotify({
          type: 'success',
          message:
            created.published === false
              ? `Saved project "${created.title}" as a draft.`
              : `Published project "${created.title}".`,
        });
        handleCancelForm();
      } else if (mode === 'edit' && editingProject) {
        const updated = await updateAdminProject(editingProject.id, payload);
        onItemsChange(mergeItemOnUpdate(items, updated));
        onNotify({
          type: 'success',
          message:
            updated.published === false
              ? `Updated project "${updated.title}" (Draft).`
              : `Updated project "${updated.title}".`,
        });
        handleCancelForm();
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to save tech project.';
      setSubmitError(msg);
      onNotify({ type: 'error', message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async (project: TechProjectItem) => {
    setDeletingId(project.id);
    try {
      await deleteAdminProject(project.id);
      onItemsChange(removeItemById(items, project.id));
      setConfirmDeleteId(null);
      onNotify({
        type: 'success',
        message: `Deleted project "${project.title}".`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to delete project.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleMoveProject = async (index: number, direction: -1 | 1) => {
    const reordered = reorderListItems(items, index, direction);
    if (reordered === items) return;
    onItemsChange(
      reordered.map((item, i) => ({
        ...item,
        index: String(i + 1).padStart(2, '0'),
      }))
    );
    try {
      const saved = await reorderAdminProjects(
        reordered.map((item) => item.id)
      );
      onItemsChange(saved);
      onNotify({ type: 'success', message: 'Project order updated.' });
    } catch (err) {
      onItemsChange(items);
      onNotify({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to reorder projects.',
      });
    }
  };

  const primaryDraftImage =
    draftImages.find((img) => img.isPrimary) ?? draftImages[0] ?? null;
  const parsedTechnologies = parseTagList(technologiesRaw);

  if (mode !== 'list') {
    return (
      <div className="rounded-xl border border-hairline bg-surface p-6 md:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-hairline pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCancelForm}
              disabled={isSaving}
              aria-label="Back to projects list"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div>
              <p className="font-mono text-[11px] text-accent">
                Tech Projects CMS
              </p>
              <h2 className="font-display text-lg font-semibold text-ink">
                {mode === 'create'
                  ? 'Add Tech Project'
                  : `Edit: ${editingProject?.title}`}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancelForm}
            disabled={isSaving}
            aria-label="Cancel project form"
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

            {/* Multi-Image Screenshot Uploader & Order Manager */}
            <div>
              <div className="flex items-center justify-between">
                <span className="block font-mono text-xs text-ink-secondary">
                  Project Screenshots (Multiple Supported, Optional)
                </span>
                <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                  {draftImages.length} / 10
                </span>
              </div>

              <label
                htmlFor="admin-project-files-input"
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={handleDrop}
                className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-5 text-center transition-colors ${
                  isDraggingFile
                    ? 'border-accent bg-elevated'
                    : 'border-hairline bg-canvas hover:border-accent/70'
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="admin-project-files-input"
                  data-testid="admin-project-files-input"
                  type="file"
                  multiple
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
                    <span>Optimizing uploaded screenshots...</span>
                  </div>
                ) : (
                  <>
                    <Upload
                      className="h-5 w-5 text-accent"
                      aria-hidden="true"
                    />
                    <p className="mt-2 text-xs font-medium text-ink">
                      Click to select one or multiple screenshots, or drag and
                      drop
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-ink-muted">
                      PNG, JPEG, WebP · Choose primary thumbnail &amp; reorder
                      below
                    </p>
                  </>
                )}
              </label>

              {imageError && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {imageError}
                </p>
              )}

              {draftImages.length > 0 && (
                <ul
                  className="mt-3 space-y-2.5"
                  data-testid="admin-project-images-list"
                >
                  {draftImages.map((img, idx) => (
                    <li
                      key={img.id}
                      data-testid={`admin-project-image-${idx}`}
                      className={`flex flex-col gap-3 rounded-xl border bg-canvas p-3 sm:flex-row sm:items-center sm:justify-between ${
                        img.isPrimary ? 'border-accent' : 'border-hairline'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={img.previewUrl}
                          alt={img.alt}
                          className="h-14 w-20 shrink-0 rounded-lg border border-hairline object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-ink-muted">
                              #{idx + 1}
                            </span>
                            {img.isPrimary && (
                              <span className="inline-flex items-center gap-1 rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[10px] text-accent">
                                <Star
                                  className="h-2.5 w-2.5 fill-current"
                                  aria-hidden="true"
                                />
                                Primary Thumbnail
                              </span>
                            )}
                            {img.byteSize && (
                              <span className="font-mono text-[10px] text-ink-muted">
                                {formatFileSize(img.byteSize)}
                              </span>
                            )}
                          </div>
                          <input
                            type="text"
                            value={img.caption}
                            maxLength={160}
                            aria-label={`Caption for screenshot ${idx + 1}`}
                            onChange={(e) => {
                              const nextCaption = e.target.value;
                              setDraftImages((prev) =>
                                prev.map((item) =>
                                  item.id === img.id
                                    ? { ...item, caption: nextCaption }
                                    : item
                                )
                              );
                            }}
                            placeholder="Optional caption..."
                            className="mt-1.5 w-full rounded-md border border-hairline bg-surface px-2.5 py-1 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {!img.isPrimary && (
                          <button
                            type="button"
                            data-testid={`set-primary-image-${idx}`}
                            onClick={() =>
                              setDraftImages((prev) =>
                                setPrimaryProjectImage(prev, img.id)
                              )
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-hairline bg-surface px-2.5 text-[11px] font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
                          >
                            <Star className="h-3 w-3" aria-hidden="true" />
                            <span>Set Primary</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={idx === 0}
                          data-testid={`move-up-image-${idx}`}
                          aria-label={`Move screenshot ${idx + 1} up`}
                          onClick={() =>
                            setDraftImages((prev) =>
                              reorderProjectImages(prev, idx, -1)
                            )
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-hairline bg-surface text-ink transition-colors hover:border-accent cursor-pointer disabled:opacity-40"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draftImages.length - 1}
                          data-testid={`move-down-image-${idx}`}
                          aria-label={`Move screenshot ${idx + 1} down`}
                          onClick={() =>
                            setDraftImages((prev) =>
                              reorderProjectImages(prev, idx, 1)
                            )
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-hairline bg-surface text-ink transition-colors hover:border-accent cursor-pointer disabled:opacity-40"
                        >
                          <ArrowDown
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          data-testid={`remove-image-${idx}`}
                          aria-label={`Remove screenshot ${idx + 1}`}
                          onClick={() =>
                            setDraftImages((prev) =>
                              removeProjectImageById(prev, img.id)
                            )
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-hairline bg-surface text-ink-secondary transition-colors hover:border-danger/60 hover:text-ink cursor-pointer"
                        >
                          <Trash2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-project-title"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Project Name
                </label>
                <input
                  id="admin-project-title"
                  data-testid="admin-project-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setFormErrors((prev) => ({ ...prev, title: undefined }));
                  }}
                  placeholder="e.g. Syllabix"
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
                  htmlFor="admin-project-role"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Your Role
                </label>
                <input
                  id="admin-project-role"
                  data-testid="admin-project-role"
                  type="text"
                  maxLength={100}
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                    setFormErrors((prev) => ({ ...prev, role: undefined }));
                  }}
                  placeholder="e.g. Lead Full-Stack Engineer"
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                {formErrors.role && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {formErrors.role}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-project-tagline"
                className="block font-mono text-xs text-ink-secondary"
              >
                Summary Headline
              </label>
              <input
                id="admin-project-tagline"
                data-testid="admin-project-tagline"
                type="text"
                maxLength={180}
                value={tagline}
                onChange={(e) => {
                  setTagline(e.target.value);
                  setFormErrors((prev) => ({ ...prev, tagline: undefined }));
                }}
                placeholder="e.g. Offline-ready lesson planning workspace for Nigerian educators"
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {formErrors.tagline && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {formErrors.tagline}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-project-category"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Category
                </label>
                <select
                  id="admin-project-category"
                  data-testid="admin-project-category"
                  value={categoryLabel}
                  onChange={(e) => setCategoryLabel(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {PROJECT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-project-blueprint"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  System Blueprint Diagram Style
                </label>
                <select
                  id="admin-project-blueprint"
                  value={diagramVariant}
                  onChange={(e) =>
                    setDiagramVariant(e.target.value as DiagramVariant)
                  }
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="systems-blueprint">Systems Blueprint</option>
                  <option value="curriculum-architecture">
                    Curriculum Architecture
                  </option>
                  <option value="typography-grid">Editorial Interface Grid</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-project-overview"
                className="block font-mono text-xs text-ink-secondary"
              >
                Project Description / Overview
              </label>
              <textarea
                id="admin-project-overview"
                data-testid="admin-project-overview"
                rows={4}
                maxLength={1200}
                value={overview}
                onChange={(e) => {
                  setOverview(e.target.value);
                  setFormErrors((prev) => ({ ...prev, overview: undefined }));
                }}
                placeholder="Explain the problem, design decisions, and measurable outcome..."
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {formErrors.overview && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {formErrors.overview}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-project-tech"
                className="block font-mono text-xs text-ink-secondary"
              >
                Technologies / Stack (comma-separated)
              </label>
              <input
                id="admin-project-tech"
                data-testid="admin-project-tech"
                type="text"
                value={technologiesRaw}
                onChange={(e) => setTechnologiesRaw(e.target.value)}
                placeholder="HTML/CSS, JavaScript, TypeScript, React, Node, Python"
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-project-architecture"
                className="block font-mono text-xs text-ink-secondary"
              >
                Architecture Note (Optional)
              </label>
              <textarea
                id="admin-project-architecture"
                rows={2}
                maxLength={600}
                value={architectureNote}
                onChange={(e) => setArchitectureNote(e.target.value)}
                placeholder="Describe data flow, offline resilience, or backend architecture..."
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-project-highlights"
                className="block font-mono text-xs text-ink-secondary"
              >
                Key Highlights (One per line, optional)
              </label>
              <textarea
                id="admin-project-highlights"
                rows={3}
                value={highlightsRaw}
                onChange={(e) => setHighlightsRaw(e.target.value)}
                placeholder={'Offline-first local sync\nSub-second mobile rendering'}
                className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-project-live-url"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  Live Demo URL (Optional)
                </label>
                <input
                  id="admin-project-live-url"
                  data-testid="admin-project-live-url"
                  type="url"
                  value={liveUrl}
                  onChange={(e) => {
                    setLiveUrl(e.target.value);
                    setFormErrors((prev) => ({ ...prev, liveUrl: undefined }));
                  }}
                  placeholder="https://..."
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                {formErrors.liveUrl && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {formErrors.liveUrl}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="admin-project-repo-url"
                  className="block font-mono text-xs text-ink-secondary"
                >
                  GitHub Repository URL (Optional)
                </label>
                <input
                  id="admin-project-repo-url"
                  data-testid="admin-project-repo-url"
                  type="url"
                  value={repoUrl}
                  onChange={(e) => {
                    setRepoUrl(e.target.value);
                    setFormErrors((prev) => ({ ...prev, repoUrl: undefined }));
                  }}
                  placeholder="https://github.com/Bukarr/..."
                  className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                {formErrors.repoUrl && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {formErrors.repoUrl}
                  </p>
                )}
              </div>
            </div>

            <label
              htmlFor="admin-project-published-toggle"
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
                    ? 'Uncheck to keep this project hidden while you refine screenshots or copy.'
                    : 'Drafts remain only inside your admin panel.'}
                </p>
              </div>
              <input
                id="admin-project-published-toggle"
                data-testid="admin-project-published-toggle"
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
                data-testid="admin-project-submit"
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
              Live Project Card Preview
            </p>
            <div className="mt-2 overflow-hidden rounded-xl border border-accent/75 bg-canvas">
              <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-hairline bg-surface">
                <EditorialMediaFrame
                  imageUrl={primaryDraftImage?.previewUrl}
                  imageAlt={title || 'Project preview'}
                  diagramVariant={diagramVariant}
                  forceDiagram={!primaryDraftImage}
                  title={title || 'Tech Project'}
                  className="h-full w-full"
                />
                {draftImages.length > 1 && (
                  <span className="absolute right-3 bottom-3 rounded-md border border-[#283547] bg-[#0B111A]/85 px-2.5 py-1 font-mono text-[11px] text-[#F2F0E9]">
                    {draftImages.length} Screenshots
                  </span>
                )}
              </div>

              <div className="p-6">
                <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3 font-mono text-xs">
                  <span className="text-accent">01 · {categoryLabel}</span>
                  <span className="text-ink-muted">{role || 'Role'}</span>
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-ink">
                  {title.trim() || 'Untitled Tech Project'}
                </h3>
                <p className="mt-1.5 text-sm font-medium text-accent">
                  {tagline.trim() || 'Short summary headline appears here'}
                </p>
                <p className="mt-3 line-clamp-3 text-sm text-ink-secondary">
                  {overview.trim() ||
                    'Your project description and engineering highlights appear here.'}
                </p>
                {parsedTechnologies.length > 0 && (
                  <p className="mt-4 border-t border-hairline pt-3 font-mono text-xs text-ink">
                    {parsedTechnologies.join(' · ')}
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
          <p className="font-mono text-xs text-accent">Tech Projects</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Engineering Projects ({items.length})
            {items.some((item) => item.published === false) && (
              <span className="ml-2 font-mono text-xs font-normal text-ink-muted">
                · {items.filter((item) => item.published === false).length} Draft
              </span>
            )}
          </h2>
        </div>

        <button
          type="button"
          data-testid="admin-add-project-button"
          onClick={openCreate}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Tech Project</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div
          data-testid="admin-projects-empty"
          className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-canvas px-6 py-14 text-center"
        >
          <Code2 className="h-7 w-7 text-accent" aria-hidden="true" />
          <h3 className="mt-4 font-display text-base font-semibold text-ink">
            No tech projects published yet
          </h3>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-ink-secondary">
            Add your software builds with single or multiple screenshots, stack
            details, live URLs, and GitHub links.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add First Project</span>
          </button>
        </div>
      ) : (
        <ul className="mt-6 space-y-3" data-testid="admin-projects-list">
          {items.map((project, idx) => {
            const isConfirming = confirmDeleteId === project.id;
            const isDeleting = deletingId === project.id;
            const thumb =
              project.images.find((i) => i.isPrimary) ?? project.images[0];

            return (
              <li
                key={project.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-hairline bg-canvas p-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-4">
                  <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-hairline bg-surface">
                    {thumb ? (
                      <img
                        src={thumb.imageUrl}
                        alt={thumb.alt}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-[10px] text-ink-muted">
                        Blueprint
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-1 font-mono text-[11px] text-accent">
                      <span>
                        {project.index || String(idx + 1).padStart(2, '0')} ·{' '}
                        {project.categoryLabel}
                      </span>
                      <span className="text-ink-muted">
                        · {project.images.length} screenshot
                        {project.images.length === 1 ? '' : 's'}
                      </span>
                      {project.published === false && (
                        <span
                          data-testid={`admin-draft-badge-project-${project.id}`}
                          className="ml-1 inline-flex items-center rounded border border-hairline bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary"
                        >
                          Draft
                        </span>
                      )}
                    </p>
                    <h3 className="mt-1 truncate font-display text-sm font-semibold text-ink">
                      {project.title}
                    </h3>
                    <p className="mt-0.5 line-clamp-1 text-xs text-ink-secondary">
                      {project.tagline}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        disabled={isDeleting}
                        data-testid={`admin-confirm-delete-project-${project.id}`}
                        onClick={() => void handleConfirmDelete(project)}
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
                            data-testid={`admin-move-up-project-${project.id}`}
                            aria-label={`Move ${project.title} up`}
                            onClick={() => void handleMoveProject(idx, -1)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:border-accent cursor-pointer disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            data-testid={`admin-move-down-project-${project.id}`}
                            aria-label={`Move ${project.title} down`}
                            onClick={() => void handleMoveProject(idx, 1)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:border-accent cursor-pointer disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label={`Edit ${project.title}`}
                        onClick={() => openEdit(project)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${project.title}`}
                        onClick={() => setConfirmDeleteId(project.id)}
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
