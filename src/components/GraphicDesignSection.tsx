import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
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
import {
  GRAPHIC_DESIGN_GALLERY,
  type GraphicDesignPiece,
} from '../data/portfolioData';
import {
  getRecenteredVirtualIndex,
  stepCarouselVirtualIndex,
  wrapCarouselIndex,
} from '../utils/portfolio';

const CLONE_COUNT = 4;
const CARD_GAP_PX = 24;
const AUTO_ADVANCE_MS = 4200;

interface VirtualSlide {
  piece: GraphicDesignPiece;
  realIndex: number;
  isClone: boolean;
  key: string;
}

interface GraphicDesignSectionProps {
  onLightboxChange?: (isOpen: boolean) => void;
}

function DesignArtworkImage({
  piece,
  mode,
}: {
  piece: GraphicDesignPiece;
  mode: 'card' | 'lightbox';
}) {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  if (hasError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#111B28] p-6 text-center">
        <p className="font-mono text-[11px] text-[#8DA9C4]">
          {piece.categoryLabel}
        </p>
        <p className="mt-2 font-display text-sm font-medium text-[#F2F0E9]">
          {piece.title}
        </p>
        <p className="mt-1 font-mono text-[11px] text-[#8593A3]">
          {piece.format}
        </p>
      </div>
    );
  }

  return (
    <img
      src={piece.imageUrl}
      alt={piece.imageAlt}
      width={mode === 'card' ? 800 : 1000}
      height={mode === 'card' ? 1000 : 1250}
      loading={mode === 'card' ? 'lazy' : 'eager'}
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
  const total = GRAPHIC_DESIGN_GALLERY.length;

  const [virtualIndex, setVirtualIndex] = useState(CLONE_COUNT);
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

  const activeRealIndex = wrapCarouselIndex(virtualIndex - CLONE_COUNT, total);
  const activePiece = GRAPHIC_DESIGN_GALLERY[activeRealIndex];
  const lightboxPiece =
    lightboxIndex !== null ? GRAPHIC_DESIGN_GALLERY[lightboxIndex] : null;

  useEffect(() => {
    onLightboxChange?.(lightboxIndex !== null);
  }, [lightboxIndex, onLightboxChange]);

  // Build leading + canonical + trailing virtual track for seamless looping
  const virtualSlides = useMemo<VirtualSlide[]>(() => {
    const leading = GRAPHIC_DESIGN_GALLERY.slice(-CLONE_COUNT).map(
      (piece, idx) => ({
        piece,
        realIndex: total - CLONE_COUNT + idx,
        isClone: true,
        key: `clone-pre-${piece.id}-${idx}`,
      })
    );
    const canonical = GRAPHIC_DESIGN_GALLERY.map((piece, idx) => ({
      piece,
      realIndex: idx,
      isClone: false,
      key: `real-${piece.id}`,
    }));
    const trailing = GRAPHIC_DESIGN_GALLERY.slice(0, CLONE_COUNT).map(
      (piece, idx) => ({
        piece,
        realIndex: idx,
        isClone: true,
        key: `clone-post-${piece.id}-${idx}`,
      })
    );
    return [...leading, ...canonical, ...trailing];
  }, [total]);

  // Measure actual card stride across mobile, tablet, and desktop breakpoints
  useEffect(() => {
    const cardEl = firstCardRef.current;
    if (!cardEl) return;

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
  }, []);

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
      setInstantSnap(false);
      setVirtualIndex((current) => {
        const { nextVirtualIndex } = stepCarouselVirtualIndex(
          current,
          delta,
          total,
          CLONE_COUNT
        );
        return nextVirtualIndex;
      });
    },
    [total]
  );

  const goToSlide = useCallback((targetRealIndex: number) => {
    setInstantSnap(false);
    setVirtualIndex(CLONE_COUNT + targetRealIndex);
  }, []);

  const handleTrackAnimationComplete = useCallback(() => {
    const recentered = getRecenteredVirtualIndex(
      virtualIndex,
      total,
      CLONE_COUNT
    );
    if (recentered !== null) {
      setInstantSnap(true);
      setVirtualIndex(recentered);
    }
  }, [virtualIndex, total]);

  const shouldAutoPlay =
    !prefersReducedMotion &&
    !isPausedByHover &&
    !isPausedByUser &&
    !isFocusWithin &&
    !isDragging &&
    lightboxIndex === null;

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
      } else if (event.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : wrapCarouselIndex(prev + 1, total)
        );
      } else if (event.key === 'ArrowLeft') {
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

  const trackX = -(virtualIndex * stridePx) + dragOffsetPx;

  return (
    <section
      id="design"
      aria-labelledby="design-heading"
      className="border-b border-[#283547] bg-[#0B111A] py-20 md:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        {/* Header Row + Studio Gallery Controls */}
        <div
          data-reveal
          className="flex flex-col justify-between gap-6 border-b border-[#283547] pb-8 lg:flex-row lg:items-end"
        >
          <div className="max-w-xl">
            <p className="font-mono text-xs tracking-wide text-[#8DA9C4]">
              Graphic Design Showcase
            </p>
            <h2
              id="design-heading"
              className="mt-3 font-display text-[clamp(1.75rem,2.8vw,2.35rem)] font-medium leading-[1.14] tracking-[-0.02em] text-[#F2F0E9]"
            >
              Flyers, posters, and disciplined visual systems.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#B5BFCA]">
              Curated 10-piece gallery spanning event flyers, educational
              posters, brand systems, and editorial layouts. Select any artwork
              for enlarged inspection.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <span
              data-testid="carousel-counter"
              className="mr-1 font-mono text-xs tabular-nums text-[#B5BFCA]"
              aria-live="polite"
            >
              {String(activeRealIndex + 1).padStart(2, '0')} /{' '}
              {String(total).padStart(2, '0')}
            </span>

            <button
              type="button"
              onClick={() => setIsPausedByUser((prev) => !prev)}
              aria-label={
                isPausedByUser
                  ? 'Resume carousel auto-advance'
                  : 'Pause carousel auto-advance'
              }
              aria-pressed={isPausedByUser}
              className="inline-flex h-10 items-center gap-2 rounded-[4px] border border-[#283547] bg-[#111B28] px-3.5 text-xs font-medium text-[#B5BFCA] whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[#8DA9C4] hover:text-[#F2F0E9] cursor-pointer"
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
                className="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-[#283547] bg-[#111B28] text-[#F2F0E9] transition-all duration-150 hover:-translate-x-0.5 hover:border-[#8DA9C4] hover:bg-[#182333] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => stepSlide(1)}
                aria-label="Next graphic design"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-[#283547] bg-[#111B28] text-[#F2F0E9] transition-all duration-150 hover:translate-x-0.5 hover:border-[#8DA9C4] hover:bg-[#182333] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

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
              const slideNumber = String(slide.realIndex + 1).padStart(2, '0');

              return (
                <div
                  key={slide.key}
                  ref={idx === 0 ? firstCardRef : undefined}
                  aria-hidden={slide.isClone || undefined}
                  data-testid={slide.isClone ? undefined : 'design-card'}
                  data-card-index={slide.isClone ? undefined : slide.realIndex}
                  className="w-[288px] sm:w-[320px] lg:w-[356px] shrink-0"
                >
                  <article
                    className={`group flex h-full flex-col overflow-hidden rounded-[4px] border bg-[#111B28] transition-colors duration-200 ${
                      isActiveSlide
                        ? 'border-[#8DA9C4]/75'
                        : 'border-[#283547] hover:border-[#8DA9C4]/60'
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
                      <div className="relative aspect-[4/5] w-full overflow-hidden border-b border-[#283547] bg-[#0B111A]">
                        <DesignArtworkImage piece={slide.piece} mode="card" />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B111A]/65 via-transparent to-transparent opacity-70 transition-opacity duration-200 group-hover:opacity-90"
                        />
                        <div className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-[3px] border border-[#283547] bg-[#0B111A]/85 px-2.5 py-1.5 font-mono text-[11px] text-[#F2F0E9] opacity-0 transition-all duration-200 translate-y-1 group-hover:translate-y-0 group-hover:opacity-100">
                          <Maximize2 className="h-3 w-3 text-[#8DA9C4]" aria-hidden="true" />
                          <span>Enlarge</span>
                        </div>
                      </div>

                      {/* Editorial card metadata */}
                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#8593A3]">
                            <span className="tabular-nums whitespace-nowrap shrink-0 text-[#8DA9C4]">
                              {slideNumber} · {slide.piece.categoryLabel}
                            </span>
                            <span className="truncate whitespace-nowrap">
                              {slide.piece.format}
                            </span>
                          </div>

                          <h3 className="mt-2.5 font-display text-base font-medium leading-snug text-[#F2F0E9] transition-colors duration-150 group-hover:text-[#8DA9C4]">
                            {slide.piece.title}
                          </h3>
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
        <div className="mt-7 flex flex-col justify-between gap-5 border-t border-[#283547]/80 pt-6 md:flex-row md:items-center">
          <div
            role="tablist"
            aria-label="Select graphic design slide"
            className="flex flex-wrap items-center gap-2"
          >
            {GRAPHIC_DESIGN_GALLERY.map((piece, idx) => {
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
                        ? 'w-7 bg-[#8DA9C4]'
                        : 'w-3 bg-[#283547] group-hover:w-4 group-hover:bg-[#8593A3]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <p className="font-mono text-xs text-[#8593A3]">
            Selected:{' '}
            <span className="text-[#F2F0E9]">{activePiece.title}</span>
            <span className="hidden sm:inline"> · Drag, swipe, or click to inspect</span>
          </p>
        </div>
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
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111A]/90 p-4 backdrop-blur-sm md:p-8"
            onClick={() => setLightboxIndex(null)}
          >
            <motion.div
              key="design-lightbox-panel"
              initial={{ opacity: 0, y: 14, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-[4px] border border-[#283547] bg-[#111B28] text-[#F2F0E9]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#283547] bg-[#111B28]/95 px-6 py-4 backdrop-blur-sm">
                <p className="font-mono text-xs text-[#8593A3]">
                  <span className="tabular-nums text-[#8DA9C4]">
                    {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
                    {String(total).padStart(2, '0')}
                  </span>
                  {' · '}
                  <span className="text-[#B5BFCA]">
                    {lightboxPiece.categoryLabel}
                  </span>
                  {' · '}
                  <span>{lightboxPiece.format}</span>
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(wrapCarouselIndex(lightboxIndex - 1, total))
                    }
                    aria-label="Previous artwork in preview"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#283547] bg-[#182333] text-[#F2F0E9] transition-colors duration-150 hover:border-[#8DA9C4] cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(wrapCarouselIndex(lightboxIndex + 1, total))
                    }
                    aria-label="Next artwork in preview"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#283547] bg-[#182333] text-[#F2F0E9] transition-colors duration-150 hover:border-[#8DA9C4] cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(null)}
                    aria-label="Close artwork preview"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#283547] bg-[#182333] text-[#F2F0E9] transition-colors duration-150 hover:border-[#8DA9C4] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="w-full border-b border-[#283547] bg-[#0B111A] p-4 md:p-6">
                <DesignArtworkImage
                  key={lightboxPiece.id}
                  piece={lightboxPiece}
                  mode="lightbox"
                />
              </div>

              <div className="p-6 md:p-8">
                <h3
                  id="design-lightbox-title"
                  className="font-display text-2xl font-medium text-[#F2F0E9]"
                >
                  {lightboxPiece.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#B5BFCA]">
                  {lightboxPiece.summary}
                </p>
                <p className="mt-4 border-t border-[#283547] pt-4 text-sm leading-relaxed text-[#8593A3]">
                  {lightboxPiece.context}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
