import { useEffect, RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

/**
 * Animaciones de entrada al hacer scroll dentro del contenedor:
 * - `data-reveal`: fade-up con desenfoque (`data-reveal-delay="0.1"` añade retardo).
 * - `data-reveal-words`: cada `.word-mask > span` sube desde detrás de su máscara.
 * - `data-reveal-line`: líneas que se dibujan de izquierda a derecha (scaleX).
 * Respeta prefers-reduced-motion.
 */
export const useReveal = (containerRef: RefObject<HTMLElement>, deps: unknown[] = []) => {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const items = gsap.utils.toArray<HTMLElement>('[data-reveal]', container);
    const wordGroups = gsap.utils.toArray<HTMLElement>('[data-reveal-words]', container);
    const lines = gsap.utils.toArray<HTMLElement>('[data-reveal-line]', container);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(items, { opacity: 1, y: 0, filter: 'none' });
      return;
    }

    const ctx = gsap.context(() => {
      items.forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 32, filter: 'blur(6px)' },
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 1,
            ease: 'power3.out',
            delay: Number(el.dataset.revealDelay ?? 0),
            clearProps: 'filter',
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          }
        );
      });

      wordGroups.forEach((group) => {
        gsap.fromTo(
          group.querySelectorAll('.word-mask > span'),
          { yPercent: 115, rotate: 4 },
          {
            yPercent: 0,
            rotate: 0,
            duration: 1.1,
            ease: 'power4.out',
            stagger: 0.07,
            scrollTrigger: { trigger: group, start: 'top 88%', once: true },
          }
        );
      });

      lines.forEach((line) => {
        gsap.fromTo(
          line,
          { scaleX: 0, transformOrigin: 'left center' },
          {
            scaleX: 1,
            duration: 1.4,
            ease: 'power3.inOut',
            scrollTrigger: { trigger: line, start: 'top 92%', once: true },
          }
        );
      });
    }, container);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
};
