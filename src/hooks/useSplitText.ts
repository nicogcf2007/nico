import { RefObject, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { isMobileDevice } from '../utils/deviceDetection';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface SplitTextOptions {
  wordSplit?: boolean;
  stagger?: number;
  duration?: number;
}

export const useSplitText = (
  ref: RefObject<HTMLElement>,
  { wordSplit = true, stagger = 0.04, duration = 0.7 }: SplitTextOptions = {}
) => {
  useEffect(() => {
    const element = ref.current;
    if (!element || isMobileDevice()) return;

    const originalText = element.textContent ?? '';
    const units = wordSplit ? originalText.split(/(\s+)/) : Array.from(originalText);
    element.innerHTML = '';

    const spans = units.map((unit) => {
      const span = document.createElement('span');
      span.textContent = unit;
      span.style.display = unit.trim() ? 'inline-block' : 'inline';
      span.style.whiteSpace = unit.trim() ? 'nowrap' : 'pre';
      span.style.transformOrigin = 'center bottom';
      element.appendChild(span);
      return span;
    }).filter((span) => span.textContent?.trim());

    const tween = gsap.fromTo(
      spans,
      { opacity: 0, y: 20, rotationY: -20 },
      {
        opacity: 1,
        y: 0,
        rotationY: 0,
        duration,
        stagger,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: element,
          start: 'top 88%',
          toggleActions: 'play none none reverse',
        },
      }
    );

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
      element.textContent = originalText;
    };
  }, [duration, ref, stagger, wordSplit]);
};
