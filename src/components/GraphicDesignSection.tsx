import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Maximize2,
  Pause,
  Pencil,
  Play,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { GraphicDesignPiece } from '../data/portfolioData';
import { fetchDesigns } from '../utils/designStorage';
import {
  mergeDesignsOnCreate,
  mergeDesignsOnUpdate,
  removeDesignById,
} from '../utils/designValidation';
import {
  buildCarouselSlides,
  getRecenteredVirtualIndex,
  stepCarouselVirtualIndex,
  wrapCarouselIndex,
} from '../utils/portfolio';
import {
  DesignManagerModal,
  type ManagerInitialIntent,
} from './DesignManagerModal';

const CLONE_COUNT = 4;
const CARD_GAP_PX = 24;
const AUTO_ADVANCE_MS = 4200;

interface GraphicDesignSectionProps {
  onLightboxChange?: (isOpen: boolean) => void;
}

function DesignArtworkImage({
  piece,
  mode,
  eager = false,
}: {
  piece: GraphicDesignPiece;
  mode: 'card' | 'lightbox';
  eager?: boolean;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const imgEl = imgRef.current;
    setHasError(false);
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [piece.imageUrl]);

  if (hasError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-surface p-6 text-center">
        <p className="font-mono text-[11px] text-accent">
          {piece.categoryLabel}
        </p>
        <p className="mt-2 font-display text-sm font-semibold text-ink">
          {piece.title}
        </p>
        <p className="mt-1 font-mono text-[11px] text-ink-muted">
          {piece.format}
        </p>
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={piece.imageUrl}
      alt={piece.imageAlt}
      width={mode === 'card' ? 800 : 1000}
      height={mode === 'card' ? 1000 : 1250}
      loading={mode === 'lightbox' || eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onLoad={() => setIsLoaded(true)}
      onError={() => setHasError(true)}
      className={
        mode === 'card'
          ? `h-full w-full object-cover transition-all duration-500 ease-out group-hover:scale-[1.03] ${
              isLoaded ? 'opacity-100' : 'opacity-0'
            }`
          : `mx-auto max-h-[60vh] w-full object-contain transition-opacity duration-200 ${
              isLoaded ? 'opacity-100' : 'opacity-0'
            }`
      }
    />
  );
}

export function GraphicDesignSection({
  onLightboxChange,
}: GraphicDesignSectionProps) {
  const prefersReducedMotion = useReducedMotion();

  const [items, setItems] = useState<GraphicDesignPiece[]>([]);
  const [isLoadingGallery, setIsLoadingGallery] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [managerIntent, setManagerIntent] = useState<ManagerInitialIntent>({
    mode: 'list',
  });

  const [virtualIndex, setVirtualIndex] = useState(0);
  const [instantSnap, setInstantSnap] = useState(false);
  const [isPausedByHover, setIsPausedByHover] = useState(false);
  const [isPausedByUser, setIsPausedByUser] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [stridePx, setStridePx] = useState(380);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const firstCardRef = useRef<HTMLDivElement | null>(null);
  const pointerStartRef = useRef<{
    x: number;
    y: number;
    pointerId: number;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const loadStoredDesigns = useCallback(async () => {
    setIsLoadingGallery(true);
    setLoadError(null);
    try {
      const loaded = await fetchDesigns();
      setItems(loaded);
      setInstantSnap(true);
      setVirtualIndex(loaded.length >= CLONE_COUNT ? CLONE_COUNT : 0);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load graphic design projects.'
      );
    } finally {
      setIsLoadingGallery(false);
    }
  }, []);

  useEffect(() => {
    void loadStoredDesigns();
  }, [loadStoredDesigns]);

  const total = items.length;
  const { slides: virtualSlides, usesClones, activeCloneCount } = useMemo(
    () => buildCarouselSlides(items, CLONE_COUNT),
    [items]
  );

  const activeRealIndex =
    total > 0 ? wrapCarouselIndex(virtualIndex - activeCloneCount, total) : 0;
  const activePiece = total > 0 ? items[activeRealIndex] : null;
  const lightboxPiece =
    lightboxIndex !== null && lightboxIndex < total
      ? items[lightboxIndex]
      : null;

  useEffect(() => {
    onLightboxChange?.(lightboxIndex !== null || isManagerOpen);
  }, [lightboxIndex, isManagerOpen, onLightboxChange]);

  // Measure actual card stride across mobile, tablet, and desktop breakpoints
  useEffect(() => {
    const cardEl = firstCardRef.current;
    if (!cardEl || total === 0) return;

    const updateStride = () => {
      const width = cardEl.getBoundingClientRect().width;
      if (width > 0) {
        setStridePx(width + CARD_GAP_PX);
      }
    };

    updateStride();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateStride);
      return () => window.removeEventListener('resize', updateStride);
    }

    const observer = new ResizeObserver(updateStride);
    observer.observe(cardEl);
    return () => observer.disconnect();
  }, [total, virtualSlides.length]);

  // Re-enable smooth transitions right after an invisible boundary snap
  useEffect(() => {
    if (!instantSnap) return;
    const rafId = window.requestAnimationFrame(() => {
      setInstantSnap(false);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [instantSnap]);

  const stepSlide = useCallback(
    (delta: number) => {
      if (total <= 1) return;
      setInstantSnap(false);
      setVirtualIndex((current) => {
        const { nextVirtualIndex } = stepCarouselVirtualIndex(
          current,
          delta,
          total,
          activeCloneCount
        );
        return nextVirtualIndex;
      });
    },
    [total, activeCloneCount]
  );

  const goToSlide = useCallback(
    (targetRealIndex: number) => {
      if (total === 0) return;
      setInstantSnap(false);
      setVirtualIndex(activeCloneCount + wrapCarouselIndex(targetRealIndex, total));
    },
    [activeCloneCount, total]
  );

  const handleTrackAnimationComplete = useCallback(() => {
    if (!usesClones) return;
    const recentered = getRecenteredVirtualIndex(
      virtualIndex,
      total,
      activeCloneCount
    );
    if (recentered !== null) {
      setInstantSnap(true);
      setVirtualIndex(recentered);
    }
  }, [usesClones, virtualIndex, total, activeCloneCount]);

  const shouldAutoPlay =
    total > 1 &&
    !prefersReducedMotion &&
    !isPausedByHover &&
    !isPausedByUser &&
    !isFocusWithin &&
    !isDragging &&
    lightboxIndex === null &&
    !isManagerOpen;

  useEffect(() => {
    if (!shouldAutoPlay) return;
    const timerId = window.setTimeout(() => {
      stepSlide(1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timerId);
  }, [shouldAutoPlay, virtualIndex, stepSlide]);

  // Lightbox body scroll lock + keyboard navigation
  useEffect(() => {
    if (lightboxIndex === null) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxIndex(null);
      } else if (event.key === 'ArrowRight' && total > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : wrapCarouselIndex(prev + 1, total)
        );
      } else if (event.key === 'ArrowLeft' && total > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : wrapCarouselIndex(prev - 1, total)
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightboxIndex, total]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (total <= 1) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointerStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    suppressNextClickRef.current = false;
    setIsDragging(false);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;

    if (Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) {
      suppressNextClickRef.current = true;
      setIsDragging(true);
      setDragOffsetPx(Math.max(-220, Math.min(220, dx)));
    }
  };

  const finishPointerGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;

    const dx = event.clientX - start.x;
    pointerStartRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);

    if (dx <= -40) {
      stepSlide(1);
    } else if (dx >= 40) {
      stepSlide(-1);
    }
  };

  const handleViewportKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>
  ) => {
    if (total <= 1) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepSlide(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepSlide(-1);
    }
  };

  const openLightbox = (realIndex: number) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    setLightboxIndex(realIndex);
  };

  const openManager = (intent: ManagerInitialIntent) => {
    setManagerIntent(intent);
    setIsManagerOpen(true);
  };

  const handleDesignCreated = (created: GraphicDesignPiece) => {
    setItems((prev) => {
      const next = mergeDesignsOnCreate(prev, created);
      const nextOffset = next.length >= CLONE_COUNT ? CLONE_COUNT : 0;
      setInstantSnap(true);
      setVirtualIndex(nextOffset + (next.length - 1));
      return next;
    });
  };

  const handleDesignUpdated = (updated: GraphicDesignPiece) => {
    setItems((prev) => mergeDesignsOnUpdate(prev, updated));
  };

  const handleDesignDeleted = (deletedId: string) => {
    setItems((prev) => {
      const next = removeDesignById(prev, deletedId);
      const nextOffset = next.length >= CLONE_COUNT ? CLONE_COUNT : 0;
      setInstantSnap(true);
      if (next.length === 0) {
        setVirtualIndex(0);
        setLightboxIndex(null);
      } else {
        setVirtualIndex(nextOffset);
        setLightboxIndex((curr) =>
          curr === null ? null : Math.min(curr, next.length - 1)
        );
      }
      return next;
    });
  };

  const trackX = -(virtualIndex * stridePx) + dragOffsetPx;

  return (
    <section
      id="design"
      aria-labelledby="design-heading"
      className="border-b border-hairline bg-canvas py-20 md:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        {/* Header Row + Studio Gallery Controls */}
        <div
          data-reveal
          className="flex flex-col justify-between gap-6 border-b border-hairline pb-8 lg:flex-row lg:items-end"
        >
          <div className="max-w-xl">
            <p className="font-mono text-xs tracking-wide text-accent">
              Graphic Design Showcase
            </p>
            <h2
              id="design-heading"
              className="mt-3 font-display text-[clamp(1.75rem,2.8vw,2.35rem)] font-semibold leading-[1.14] tracking-[-0.025em] text-ink"
            >
              Flyers, posters, and disciplined visual systems.
            </h2>
            <p className="mt-3 text-sm font-normal leading-[1.68] text-ink-secondary">
              Curated gallery spanning event flyers, educational posters, brand
              systems, and editorial layouts. Select any artwork for enlarged
              inspection.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {total > 0 && (
              <>
                <span
                  data-testid="carousel-counter"
                  className="mr-1 font-mono text-xs tabular-nums text-ink-secondary"
                  aria-live="polite"
                >
                  {String(activeRealIndex + 1).padStart(2, '0')} /{' '}
                  {String(total).padStart(2, '0')}
                </span>

                {total > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsPausedByUser((prev) => !prev)}
                      aria-label={
                        isPausedByUser
                          ? 'Resume carousel auto-advance'
                          : 'Pause carousel auto-advance'
                      }
                      aria-pressed={isPausedByUser}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-hairline bg-surface px-3.5 text-xs font-medium text-ink-secondary whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-accent hover:text-ink cursor-pointer"
                    >
                      {isPausedByUser ? (
                        <>
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Play</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => stepSlide(-1)}
                        aria-label="Previous graphic design"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-all duration-150 hover:-translate-x-0.5 hover:border-accent hover:bg-elevated cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => stepSlide(1)}
                        aria-label="Next graphic design"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-all duration-150 hover:translate-x-0.5 hover:border-accent hover:bg-elevated cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </>
                )}
              </>
            )}

            {/* Discreet Portfolio Management Control */}
            <button
              type="button"
              data-testid="design-manage-button"
              onClick={() =>
                openManager(total === 0 ? { mode: 'create' } : { mode: 'list' })
              }
              aria-label={
                total === 0
                  ? 'Add graphic design project'
                  : 'Manage graphic design gallery'
              }
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-hairline bg-surface px-3.5 text-xs font-medium text-ink-secondary whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-accent hover:text-ink cursor-pointer"
            >
              {total === 0 ? (
                <>
                  <Plus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>Add Project</span>
                </>
              ) : (
                <>
                  <SlidersHorizontal
                    className="h-3.5 w-3.5 text-accent"
                    aria-hidden="true"
                  />
                  <span>Manage</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Loading, Error, Empty State, or Interactive Carousel */}
        {isLoadingGallery ? (
          <div
            data-testid="design-loading-state"
            className="mt-10 flex min-h-[320px] items-center justify-center rounded-xl border border-hairline bg-surface/60 px-6 py-16"
          >
            <div className="flex items-center gap-3 font-mono text-xs text-ink-secondary">
              <Loader2
                className="h-4 w-4 animate-spin text-accent"
                aria-hidden="true"
              />
              <span>Loading graphic design showcase...</span>
            </div>
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="mt-10 flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-hairline bg-surface px-6 py-14 text-center"
          >
            <p className="text-sm text-ink-secondary">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadStoredDesigns()}
              className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-hairline bg-elevated px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-accent cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : total === 0 ? (
          <div
            data-testid="design-empty-state"
            className="mt-10 flex flex-col items-center justify-center rounded-xl border border-hairline bg-surface px-6 py-16 text-center md:py-20"
          >
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-hairline bg-canvas text-accent">
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-4 font-mono text-xs tracking-wide text-accent">
              00 Projects Published
            </p>
            <h3 className="mt-2 font-display text-lg font-semibold tracking-[-0.015em] text-ink">
              Ready for your graphic design work.
            </h3>
            <p className="mt-2 max-w-md text-sm font-normal leading-[1.68] text-ink-secondary">
              Upload your event flyers, posters, brand systems, and editorial
              compositions directly from your device to populate the showcase
              carousel.
            </p>
            <button
              type="button"
              data-testid="empty-add-project-button"
              onClick={() => openManager({ mode: 'create' })}
              className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-xs font-medium text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Project</span>
            </button>
          </div>
        ) : (
          <>
            {/* Interactive Carousel Viewport */}
            <div
              role="region"
              aria-roledescription="carousel"
              aria-label="Graphic design showcase gallery"
              data-testid="design-carousel"
              onMouseEnter={() => setIsPausedByHover(true)}
              onMouseLeave={() => setIsPausedByHover(false)}
              onFocusCapture={() => setIsFocusWithin(true)}
              onBlurCapture={() => setIsFocusWithin(false)}
              onKeyDown={handleViewportKeyDown}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishPointerGesture}
              onPointerCancel={finishPointerGesture}
              className="relative mt-10 overflow-hidden select-none touch-pan-y"
            >
              <motion.div
                data-testid="design-carousel-track"
                className="flex items-stretch gap-6 will-change-transform"
                animate={{ x: trackX }}
                transition={
                  instantSnap || isDragging || prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.65, ease: [0.16, 1, 0.3, 1] }
                }
                onAnimationComplete={handleTrackAnimationComplete}
              >
                {virtualSlides.map((slide, idx) => {
                  const isActiveSlide =
                    !slide.isClone && slide.realIndex === activeRealIndex;
                  const slideNumber = String(slide.realIndex + 1).padStart(
                    2,
                    '0'
                  );

                  return (
                    <div
                      key={slide.key}
                      ref={idx === 0 ? firstCardRef : undefined}
                      aria-hidden={slide.isClone || undefined}
                      data-testid={slide.isClone ? undefined : 'design-card'}
                      data-card-index={
                        slide.isClone ? undefined : slide.realIndex
                      }
                      className="w-[288px] sm:w-[320px] lg:w-[356px] shrink-0"
                    >
                      <article
                        className={`group flex h-full flex-col overflow-hidden rounded-xl border bg-surface transition-colors duration-200 ${
                          isActiveSlide
                            ? 'border-accent/75'
                            : 'border-hairline hover:border-accent/60'
                        }`}
                      >
                        <button
                          type="button"
                          tabIndex={slide.isClone ? -1 : 0}
                          onClick={() => openLightbox(slide.realIndex)}
                          aria-label={`Inspect graphic design ${slideNumber}: ${slide.piece.title}`}
                          className="flex h-full w-full flex-col text-left cursor-pointer focus-visible:outline-offset-[-2px]"
                        >
                          {/* Uniform 4:5 image stage with object-fit: cover & fallback */}
                          <div className="relative aspect-[4/5] w-full overflow-hidden border-b border-hairline bg-canvas">
                            <DesignArtworkImage
                              piece={slide.piece}
                              mode="card"
                              eager={!slide.isClone && slide.realIndex < 4}
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B111A]/45 via-transparent to-transparent opacity-60 transition-opacity duration-200 group-hover:opacity-80"
                            />
                            <div className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-md border border-[#283547] bg-[#0B111A]/85 px-2.5 py-1.5 font-mono text-[11px] text-[#F2F0E9] opacity-0 transition-all duration-200 translate-y-1 group-hover:translate-y-0 group-hover:opacity-100">
                              <Maximize2
                                className="h-3 w-3 text-[#8DA9C4]"
                                aria-hidden="true"
                              />
                              <span>Enlarge</span>
                            </div>
                          </div>

                          {/* Editorial card metadata */}
                          <div className="flex flex-1 flex-col justify-between p-5">
                            <div>
                              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
                                <span className="tabular-nums whitespace-nowrap shrink-0 text-accent">
                                  {slideNumber} · {slide.piece.categoryLabel}
                                </span>
                                <span className="truncate whitespace-nowrap">
                                  {slide.piece.format}
                                </span>
                              </div>

                              <h3 className="mt-2.5 font-display text-base font-semibold leading-snug tracking-[-0.015em] text-ink transition-colors duration-150 group-hover:text-accent">
                                {slide.piece.title}
                              </h3>

                              <p className="mt-1.5 line-clamp-2 text-[13px] font-normal leading-[1.55] text-ink-secondary">
                                {slide.piece.description}
                              </p>
                            </div>
                          </div>
                        </button>
                      </article>
                    </div>
                  );
                })}
              </motion.div>
            </div>

            {/* Pagination Indicators & Active Piece Caption */}
            <div className="mt-7 flex flex-col justify-between gap-5 border-t border-hairline/80 pt-6 md:flex-row md:items-center">
              <div
                role="tablist"
                aria-label="Select graphic design slide"
                className="flex flex-wrap items-center gap-2"
              >
                {items.map((piece, idx) => {
                  const isSelected = idx === activeRealIndex;
                  return (
                    <button
                      key={piece.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      aria-label={`View slide ${idx + 1}: ${piece.title}`}
                      onClick={() => goToSlide(idx)}
                      className="group inline-flex h-8 items-center justify-center px-1 cursor-pointer"
                    >
                      <span
                        className={`block h-[3px] rounded-[1px] transition-all duration-200 ${
                          isSelected
                            ? 'w-7 bg-accent'
                            : 'w-3 bg-hairline group-hover:w-4 group-hover:bg-ink-muted'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {activePiece && (
                <p className="font-mono text-xs text-ink-muted">
                  Selected:{' '}
                  <span className="text-ink">{activePiece.title}</span>
                  <span className="hidden sm:inline">
                    {' '}
                    · Drag, swipe, or click to inspect
                  </span>
                </p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Enlarged Artwork Preview Lightbox */}
      <AnimatePresence>
        {lightboxPiece && lightboxIndex !== null && (
          <motion.div
            key="design-lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="design-lightbox-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111A]/85 p-4 backdrop-blur-sm md:p-8"
            onClick={() => setLightboxIndex(null)}
          >
            <motion.div
              key="design-lightbox-panel"
              initial={{ opacity: 0, y: 14, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-hairline bg-surface text-ink"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-hairline bg-surface/95 px-6 py-4 backdrop-blur-sm">
                <p className="font-mono text-xs text-ink-muted">
                  <span className="tabular-nums text-accent">
                    {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
                    {String(total).padStart(2, '0')}
                  </span>
                  {' · '}
                  <span className="text-ink-secondary">
                    {lightboxPiece.categoryLabel}
                  </span>
                  {' · '}
                  <span>{lightboxPiece.format}</span>
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="lightbox-edit-button"
                    onClick={() => {
                      const target = lightboxPiece;
                      setLightboxIndex(null);
                      openManager({ mode: 'edit', piece: target });
                    }}
                    aria-label="Edit this graphic design"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-hairline bg-elevated px-3 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:border-accent hover:text-ink cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Edit</span>
                  </button>

                  {total > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxIndex(
                            wrapCarouselIndex(lightboxIndex - 1, total)
                          )
                        }
                        aria-label="Previous artwork in preview"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink transition-colors duration-150 hover:border-accent cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxIndex(
                            wrapCarouselIndex(lightboxIndex + 1, total)
                          )
                        }
                        aria-label="Next artwork in preview"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink transition-colors duration-150 hover:border-accent cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(null)}
                    aria-label="Close artwork preview"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink transition-colors duration-150 hover:border-accent cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="w-full border-b border-hairline bg-canvas p-4 md:p-6">
                <DesignArtworkImage
                  key={lightboxPiece.id}
                  piece={lightboxPiece}
                  mode="lightbox"
                />
              </div>

              <div className="p-6 md:p-8">
                <h3
                  id="design-lightbox-title"
                  className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink"
                >
                  {lightboxPiece.title}
                </h3>
                <p className="mt-3 text-sm font-normal leading-[1.7] text-ink-secondary">
                  {lightboxPiece.description}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Discreet Design Management Interface Modal */}
      <DesignManagerModal
        isOpen={isManagerOpen}
        initialIntent={managerIntent}
        items={items}
        onClose={() => setIsManagerOpen(false)}
        onCreated={handleDesignCreated}
        onUpdated={handleDesignUpdated}
        onDeleted={handleDesignDeleted}
      />
    </section>
  );
}
