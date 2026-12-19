import {
  Check,
  Loader2,
  RotateCcw,
  Upload,
  UserRound,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import { PROFILE_MEDIA } from '../../data/mediaAssets';
import { PROFILE, type DisplayPictureItem } from '../../data/portfolioData';
import {
  deleteAdminDisplayPicture,
  saveAdminDisplayPicture,
} from '../../utils/cmsStorage';
import { formatFileSize } from '../../utils/designValidation';
import {
  optimizeDesignImage,
  type OptimizedImageResult,
} from '../../utils/imageOptimizer';

interface AdminDisplayPictureTabProps {
  current: DisplayPictureItem | null;
  onChange: (next: DisplayPictureItem | null) => void;
  onNotify: (notice: { type: 'success' | 'error'; message: string }) => void;
}

export function AdminDisplayPictureTab({
  current,
  onChange,
  onNotify,
}: AdminDisplayPictureTabProps) {
  const [caption, setCaption] = useState(current?.caption ?? '');
  const [imageAlt, setImageAlt] = useState(current?.imageAlt ?? '');
  const [optimizedImage, setOptimizedImage] =
    useState<OptimizedImageResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCaption(current?.caption ?? '');
    setImageAlt(current?.imageAlt ?? '');
  }, [current]);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setImageError(null);
    setIsOptimizing(true);
    try {
      const optimized = await optimizeDesignImage(file);
      setOptimizedImage(optimized);
    } catch (err) {
      setImageError(
        err instanceof Error
          ? err.message
          : 'Unable to process the selected portrait image.'
      );
      setOptimizedImage(null);
    } finally {
      setIsOptimizing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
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

    if (!optimizedImage && !current?.imageUrl) {
      setImageError('Please upload a PNG, JPEG, or WebP portrait image first.');
      return;
    }

    setImageError(null);
    setIsSaving(true);
    try {
      const saved = await saveAdminDisplayPicture({
        imageDataUrl: optimizedImage?.dataUrl,
        caption: caption.trim() || undefined,
        imageAlt: imageAlt.trim() || undefined,
        format: optimizedImage?.formatLabel ?? current?.format,
        width: optimizedImage?.width ?? current?.width,
        height: optimizedImage?.height ?? current?.height,
        byteSize: optimizedImage?.byteSize ?? current?.byteSize,
      });
      onChange(saved);
      setOptimizedImage(null);
      onNotify({
        type: 'success',
        message: 'Display picture updated in the Hero section (Fig 1).',
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to save display picture.';
      setImageError(msg);
      onNotify({ type: 'error', message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setIsResetting(true);
    try {
      await deleteAdminDisplayPicture();
      onChange(null);
      setOptimizedImage(null);
      setCaption('');
      setImageAlt('');
      setConfirmReset(false);
      onNotify({
        type: 'success',
        message: 'Reset Hero Fig 1 back to the default visual.',
      });
    } catch (err) {
      onNotify({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Failed to reset display picture.',
      });
    } finally {
      setIsResetting(false);
    }
  };

  const previewUrl =
    optimizedImage?.dataUrl || current?.imageUrl || PROFILE_MEDIA.heroStudio.src;
  const previewIsCustom = Boolean(optimizedImage?.dataUrl || current?.imageUrl);
  const previewCaption = caption.trim() || PROFILE.heroVisual.caption;

  return (
    <div className="rounded-xl border border-hairline bg-surface p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <p className="font-mono text-xs text-accent">Hero Display Picture</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Profile Portrait (Fig 1)
          </h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Upload your portrait to replace Fig 1 on the right side of the Hero
            section.
          </p>
        </div>

        {current && (
          <div className="flex items-center gap-2">
            {confirmReset ? (
              <>
                <button
                  type="button"
                  disabled={isResetting}
                  data-testid="admin-dp-confirm-reset"
                  onClick={() => void handleConfirmReset()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-danger/60 bg-danger/15 px-3 text-xs font-medium text-ink transition-colors hover:bg-danger/25 cursor-pointer disabled:opacity-50"
                >
                  {isResetting ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Confirm Reset</span>
                </button>
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={() => setConfirmReset(false)}
                  className="inline-flex min-h-[38px] items-center rounded-lg border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="admin-dp-reset-button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-3.5 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-danger/60 hover:text-ink cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset to Default</span>
              </button>
            )}
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12"
      >
        <div className="space-y-5 lg:col-span-7">
          <div>
            <span className="block font-mono text-xs text-ink-secondary">
              {current ? 'Replace Display Picture' : 'Upload Display Picture'}
            </span>
            <label
              htmlFor="admin-dp-file-input"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={handleDrop}
              className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-8 text-center transition-colors ${
                isDraggingFile
                  ? 'border-accent bg-elevated'
                  : 'border-hairline bg-canvas hover:border-accent/70'
              }`}
            >
              <input
                ref={fileInputRef}
                id="admin-dp-file-input"
                data-testid="admin-dp-file-input"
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
                  <span>Optimizing portrait for display...</span>
                </div>
              ) : (
                <>
                  <Upload
                    className="h-5 w-5 text-accent"
                    aria-hidden="true"
                  />
                  <p className="mt-2.5 text-xs font-medium text-ink">
                    {optimizedImage
                      ? 'Click or drop to pick a different photo'
                      : current
                        ? 'Click or drop to upload a new portrait'
                        : 'Click to upload your photo or drag and drop'}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-ink-muted">
                    PNG, JPEG, or WebP · Automatically top-framed for portraits
                  </p>
                </>
              )}
            </label>

            {optimizedImage && (
              <p className="mt-2 font-mono text-[11px] text-accent">
                Ready to save: {optimizedImage.formatLabel} ·{' '}
                {formatFileSize(optimizedImage.byteSize)}
              </p>
            )}

            {imageError && (
              <p role="alert" className="mt-1.5 text-xs text-danger">
                {imageError}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="admin-dp-caption"
              className="block font-mono text-xs text-ink-secondary"
            >
              Fig 1 Caption (Optional)
            </label>
            <input
              id="admin-dp-caption"
              data-testid="admin-dp-caption"
              type="text"
              maxLength={80}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={PROFILE.heroVisual.caption}
              className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-dp-alt"
              className="block font-mono text-xs text-ink-secondary"
            >
              Image Alt Text (Optional)
            </label>
            <input
              id="admin-dp-alt"
              data-testid="admin-dp-alt"
              type="text"
              maxLength={140}
              value={imageAlt}
              onChange={(e) => setImageAlt(e.target.value)}
              placeholder={`Portrait of ${PROFILE.name} (${PROFILE.moniker})`}
              className="mt-2 w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline pt-4">
            <button
              type="submit"
              data-testid="admin-dp-submit"
              disabled={isSaving || isOptimizing || (!optimizedImage && !current)}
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
              ) : (
                <>
                  <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save Display Picture</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <p className="font-mono text-xs text-ink-secondary">
            Live Hero Fig 1 Preview
          </p>
          <figure className="mt-2 overflow-hidden rounded-xl border border-accent/75 bg-canvas">
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface">
              <img
                src={previewUrl}
                alt={imageAlt.trim() || `Portrait of ${PROFILE.name}`}
                className={`h-full w-full object-cover ${
                  previewIsCustom ? 'object-top' : 'object-center'
                }`}
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B111A]/55 via-transparent to-[#0B111A]/10"
                aria-hidden="true"
              />
              <span className="absolute top-3 left-3 rounded-md border border-white/15 bg-[#0B111A]/80 px-2 py-0.5 font-mono text-[10px] text-[#F2F0E9]">
                {previewIsCustom ? 'Custom Portrait' : 'Default Fig 1'}
              </span>
            </div>
            <figcaption className="flex items-center justify-between gap-4 border-t border-hairline px-4 py-3 font-mono text-xs text-ink-muted">
              <span className="truncate">{previewCaption}</span>
              <span className="tabular-nums text-ink-secondary">2026</span>
            </figcaption>
          </figure>
        </div>
      </form>
    </div>
  );
}
