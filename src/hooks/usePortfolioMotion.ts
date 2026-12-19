import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

interface UsePortfolioMotionOptions {
  isOverlayOpen: boolean;
  disabled?: boolean;
  layoutKey?: string;
}

export function usePortfolioMotion({
  isOverlayOpen,
  disabled = false,
  layoutKey = '',
}: UsePortfolioMotionOptions) {
  const lenisRef = useRef<Lenis | null>(null);
  const checkRevealsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (disabled) {
      return;
    }

    const mm = gsap.matchMedia();

    // Core entrance, smooth wheel scrolling & scroll-triggered reveals
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const lenis = new Lenis({
        duration: 1.0,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.3,
      });

      lenisRef.current = lenis;

      const handleLenisScroll = () => {
        ScrollTrigger.update();
      };
      lenis.on('scroll', handleLenisScroll);

      const tickerCallback = (time: number) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(tickerCallback);
      gsap.ticker.lagSmoothing(0);

      const revealedElements = new WeakSet<HTMLElement>();
      let observer: IntersectionObserver | null = null;

      const ctx = gsap.context(() => {
        // 1. Hero entrance typography & frame settle
        const heroItems = gsap.utils.toArray<HTMLElement>('[data-hero-animate]');
        if (heroItems.length > 0) {
          gsap.fromTo(
            heroItems,
            { opacity: 0, y: 16 },
            {
              opacity: 1,
              y: 0,
              duration: 0.5,
              stagger: 0.055,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            }
          );
        }

        const revealBlock = (block: HTMLElement, immediate = false) => {
          if (revealedElements.has(block)) return;
          revealedElements.add(block);
          observer?.unobserve(block);

          if (immediate) {
            gsap.set(block, { clearProps: 'transform,opacity' });
            return;
          }

          gsap.to(block, {
            opacity: 1,
            y: 0,
            duration: 0.52,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          });
        };

        const revealGroup = (group: HTMLElement, immediate = false) => {
          if (revealedElements.has(group)) return;
          revealedElements.add(group);
          observer?.unobserve(group);

          const children = group.querySelectorAll<HTMLElement>(
            '[data-reveal-item]'
          );
          if (children.length === 0) return;

          if (immediate) {
            gsap.set(children, { clearProps: 'transform,opacity' });
            return;
          }

          gsap.to(children, {
            opacity: 1,
            y: 0,
            duration: 0.48,
            stagger: 0.055,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          });
        };

        const revealTargets = [
          ...gsap.utils.toArray<HTMLElement>('[data-reveal]'),
          ...gsap.utils.toArray<HTMLElement>('[data-reveal-group]'),
        ];

        const checkVisibleOrPassed = () => {
          const triggerY = window.innerHeight * 0.96;
          for (const el of revealTargets) {
            if (!el.isConnected || revealedElements.has(el)) continue;
            const rect = el.getBoundingClientRect();
            if (rect.top <= triggerY) {
              if (el.hasAttribute('data-reveal-group')) {
                revealGroup(el);
              } else {
                revealBlock(el);
              }
            }
          }
        };

        checkRevealsRef.current = checkVisibleOrPassed;

        if (typeof IntersectionObserver !== 'undefined') {
          observer = new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                const target = entry.target as HTMLElement;
                if (
                  entry.isIntersecting ||
                  entry.boundingClientRect.top <= window.innerHeight
                ) {
                  if (target.hasAttribute('data-reveal-group')) {
                    revealGroup(target);
                  } else {
                    revealBlock(target);
                  }
                }
              }
            },
            {
              rootMargin: '0px 0px -4% 0px',
              threshold: 0.01,
            }
          );

          const initialTriggerY = window.innerHeight * 0.98;
          for (const el of revealTargets) {
            const rect = el.getBoundingClientRect();
            if (rect.top <= initialTriggerY) {
              // Already visible or above viewport — never hide it
              if (el.hasAttribute('data-reveal-group')) {
                revealGroup(el, true);
              } else {
                revealBlock(el, true);
              }
            } else {
              if (el.hasAttribute('data-reveal-group')) {
                const children = el.querySelectorAll<HTMLElement>(
                  '[data-reveal-item]'
                );
                if (children.length > 0) {
                  gsap.set(children, { opacity: 0, y: 16 });
                }
              } else {
                gsap.set(el, { opacity: 0, y: 18 });
              }
              observer.observe(el);
            }
          }
        }
      });

      let refreshRaf = 0;
      const scheduleRefresh = () => {
        if (refreshRaf) return;
        refreshRaf = window.requestAnimationFrame(() => {
          refreshRaf = 0;
          lenis.resize();
          ScrollTrigger.refresh();
          checkRevealsRef.current?.();
        });
      };

      const mainEl = document.getElementById('main-content');
      const resizeObserver =
        typeof ResizeObserver !== 'undefined' && mainEl
          ? new ResizeObserver(scheduleRefresh)
          : null;
      if (resizeObserver && mainEl) {
        resizeObserver.observe(mainEl);
      }

      window.addEventListener('resize', scheduleRefresh);
      ScrollTrigger.refresh();

      return () => {
        if (refreshRaf) {
          window.cancelAnimationFrame(refreshRaf);
        }
        window.removeEventListener('resize', scheduleRefresh);
        resizeObserver?.disconnect();
        observer?.disconnect();
        checkRevealsRef.current = null;
        ctx.revert();
        gsap.ticker.remove(tickerCallback);
        lenis.off('scroll', handleLenisScroll);
        lenis.destroy();
        lenisRef.current = null;
      };
    });

    // Desktop-only subtle parallax scrub to preserve mobile frame budget
    mm.add('(prefers-reduced-motion: no-preference) and (min-width: 1024px)', () => {
      const ctx = gsap.context(() => {
        const heroParallax = document.querySelector<HTMLElement>(
          '[data-hero-parallax]'
        );
        const heroSection = document.getElementById('top');
        if (heroParallax && heroSection) {
          gsap.fromTo(
            heroParallax,
            { yPercent: -3 },
            {
              yPercent: 4,
              ease: 'none',
              scrollTrigger: {
                trigger: heroSection,
                start: 'top top',
                end: 'bottom top',
                scrub: true,
              },
            }
          );
        }
      });

      return () => ctx.revert();
    });

    return () => {
      mm.revert();
    };
  }, [disabled]);

  // Re-sync Lenis bounds, ScrollTrigger positions, and visible reveals when sections appear/hide
  useEffect(() => {
    if (disabled) return;
    const rafId = window.requestAnimationFrame(() => {
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
      checkRevealsRef.current?.();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [disabled, layoutKey]);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (isOverlayOpen) {
      lenis.stop();
    } else {
      lenis.start();
    }
  }, [isOverlayOpen]);

  const scrollToTarget = useCallback((targetId: string) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (targetId === 'top') {
      if (lenisRef.current && !prefersReduced) {
        lenisRef.current.scrollTo(0, { duration: 0.9 });
      } else {
        window.scrollTo({
          top: 0,
          behavior: prefersReduced ? 'auto' : 'smooth',
        });
      }
      return;
    }

    const element = document.getElementById(targetId);
    if (!element) return;

    if (lenisRef.current && !prefersReduced) {
      lenisRef.current.scrollTo(element, {
        offset: -64,
        duration: 0.95,
      });
    } else {
      element.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  }, []);

  return { scrollToTarget };
}
