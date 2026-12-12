import { CSSProperties, RefObject, useEffect, useRef } from 'react';
import { isMobileDevice } from '../utils/deviceDetection';

interface MagneticHoverOptions {
  strength?: number;
  lerp?: number;
}

export const useMagneticHover = <T extends HTMLElement>({
  strength = 15,
  lerp = 0.16,
}: MagneticHoverOptions = {}): { ref: RefObject<T>; style: CSSProperties } => {
  const ref = useRef<T>(null);
  const frameRef = useRef<number | null>(null);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element || isMobileDevice()) return;

    let active = false;

    // El transform se escribe directamente en el elemento: sin setState por frame, no hay re-render de React.
    const tick = () => {
      currentRef.current.x += (targetRef.current.x - currentRef.current.x) * lerp;
      currentRef.current.y += (targetRef.current.y - currentRef.current.y) * lerp;
      element.style.transform = `translate3d(${currentRef.current.x.toFixed(2)}px, ${currentRef.current.y.toFixed(2)}px, 0)`;

      if (
        active ||
        Math.abs(currentRef.current.x) > 0.1 ||
        Math.abs(currentRef.current.y) > 0.1
      ) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        frameRef.current = null;
      }
    };

    const startTick = () => {
      if (frameRef.current === null) {
        frameRef.current = requestAnimationFrame(tick);
      }
    };

    const handleMouseMove = (event: MouseEvent) => {
      const rect = element.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width - 0.5) * strength;
      const y = ((event.clientY - rect.top) / rect.height - 0.5) * strength;
      targetRef.current = { x, y };
      active = true;
      startTick();
    };

    const handleMouseLeave = () => {
      targetRef.current = { x: 0, y: 0 };
      active = false;
      startTick();
    };

    element.addEventListener('mousemove', handleMouseMove, { passive: true });
    element.addEventListener('mouseleave', handleMouseLeave, { passive: true });

    return () => {
      element.removeEventListener('mousemove', handleMouseMove);
      element.removeEventListener('mouseleave', handleMouseLeave);
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [strength, lerp]);

  // Estilo estático: React no vuelve a escribir transform mientras el hook lo anima.
  return {
    ref,
    style: {
      willChange: 'transform',
    },
  };
};
