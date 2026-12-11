import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

interface UsePortfolioMotionOptions {
  isOverlayOpen: boolean;
}

export function usePortfolioMotion({ isOverlayOpen }: UsePortfolioMotionOptions) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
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

        // 2. Scroll-triggered section & item reveals
        const revealBlocks = gsap.utils.toArray<HTMLElement>('[data-reveal]');
        for (const block of revealBlocks) {
          gsap.fromTo(
            block,
            { opacity: 0, y: 18 },
            {
              opacity: 1,
              y: 0,
              duration: 0.55,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: block,
                start: 'top 92%',
                once: true,
                fastScrollEnd: true,
              },
            }
          );
        }

        const revealGroups =
          gsap.utils.toArray<HTMLElement>('[data-reveal-group]');
        for (const group of revealGroups) {
          const children = group.querySelectorAll<HTMLElement>(
            '[data-reveal-item]'
          );
          if (children.length === 0) continue;

          gsap.fromTo(
            children,
            { opacity: 0, y: 16 },
            {
              opacity: 1,
              y: 0,
              duration: 0.5,
              stagger: 0.06,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: group,
                start: 'top 92%',
                once: true,
                fastScrollEnd: true,
              },
            }
          );
        }
      });

      ScrollTrigger.refresh();

      return () => {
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
  }, []);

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
