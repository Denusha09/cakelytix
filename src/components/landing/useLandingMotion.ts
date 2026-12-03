import { useEffect, useLayoutEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export function useLandingMotion(root: RefObject<HTMLElement | null>, ready: boolean) {
  useLayoutEffect(() => {
    if (!ready || !root.current) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      root.current.querySelectorAll<HTMLElement>('[data-reveal], [data-word], [data-hero-item]').forEach((node) => {
        node.style.opacity = '1';
        node.style.transform = 'none';
      });
      return;
    }

    const context = gsap.context(() => {
      const hero = gsap.timeline({ defaults: { ease: 'power3.out' } });
      hero
        .from('[data-hero-line]', { yPercent: 115, duration: 1, stagger: 0.11 })
        .from('[data-hero-item]', { y: 28, opacity: 0, duration: 0.7, stagger: 0.1 }, '-=0.55')
        .from('.clx-hero-stage', { scale: 0.94, opacity: 0, duration: 1.05 }, '-=0.9');

      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
        gsap.from(element, {
          y: 54,
          opacity: 0,
          duration: 0.9,
          ease: 'power3.out',
          clearProps: 'opacity,transform',
          scrollTrigger: { trigger: element, start: 'top 88%', once: true },
        });
      });

      gsap.utils.toArray<HTMLElement>('[data-stagger]').forEach((group) => {
        gsap.from(Array.from(group.children), {
          y: 44,
          opacity: 0,
          duration: 0.75,
          stagger: 0.09,
          ease: 'power3.out',
          clearProps: 'opacity,transform',
          scrollTrigger: { trigger: group, start: 'top 85%', once: true },
        });
      });

      gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((element) => {
        gsap.to(element, {
          yPercent: -8,
          ease: 'none',
          scrollTrigger: { trigger: element.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.8 },
        });
      });

      gsap.to('.clx-page', {
        '--clx-progress': '100%',
        ease: 'none',
        scrollTrigger: { trigger: '.clx-page', start: 'top top', end: 'bottom bottom', scrub: true },
      });
    }, root);

    ScrollTrigger.refresh();
    const timer1 = window.setTimeout(() => ScrollTrigger.refresh(), 250);
    const timer2 = window.setTimeout(() => ScrollTrigger.refresh(), 800);
    const onWindowLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onWindowLoad);

    return () => {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      window.removeEventListener('load', onWindowLoad);
      context.revert();
    };
  }, [ready, root]);
}

export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ duration: 1.05, smoothWheel: true, wheelMultiplier: 0.9 });
    const update = (time: number) => lenis.raf(time * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(update);
      lenis.destroy();
    };
  }, [enabled]);
}
