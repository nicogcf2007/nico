import React, { useEffect, useRef, useState } from 'react';
import { isMobileDevice } from '../utils/deviceDetection';

const interactiveSelector = 'a, button, input, textarea, select, [role="button"], [data-interactive="true"]';
const EASE = 0.12;
const EPSILON = 0.1;
const HALF_SIZE = 150;
const OFFSCREEN = -200;

const CursorGlow: React.FC = () => {
  const glowRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const targetRef = useRef({ x: OFFSCREEN, y: OFFSCREEN });
  const currentRef = useRef({ x: OFFSCREEN, y: OFFSCREEN });
  const interactiveRef = useRef(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (isMobileDevice()) return;

    setEnabled(true);

    // Escribe directamente en el DOM: sin setState ni re-render por frame.
    const render = () => {
      const el = glowRef.current;
      if (el) {
        const { x, y } = currentRef.current;
        el.style.transform = `translate3d(${x - HALF_SIZE}px, ${y - HALF_SIZE}px, 0)`;
      }
    };

    const tick = () => {
      frameRef.current = null;
      if (document.hidden) return;

      const cur = currentRef.current;
      const tgt = targetRef.current;
      cur.x += (tgt.x - cur.x) * EASE;
      cur.y += (tgt.y - cur.y) * EASE;

      if (Math.abs(tgt.x - cur.x) < EPSILON && Math.abs(tgt.y - cur.y) < EPSILON) {
        // Convergido: fija la posición exacta y para el bucle hasta el siguiente movimiento.
        cur.x = tgt.x;
        cur.y = tgt.y;
        render();
        return;
      }

      render();
      frameRef.current = requestAnimationFrame(tick);
    };

    const start = () => {
      if (frameRef.current === null && !document.hidden) {
        frameRef.current = requestAnimationFrame(tick);
      }
    };

    const setInteractive = (value: boolean) => {
      if (interactiveRef.current === value) return;
      interactiveRef.current = value;
      if (glowRef.current) {
        glowRef.current.style.opacity = value ? '0.05' : '1';
      }
    };

    const handleMouseMove = (event: MouseEvent) => {
      targetRef.current = { x: event.clientX, y: event.clientY };
      setInteractive(Boolean((event.target as Element | null)?.closest?.(interactiveSelector)));
      start();
    };

    const handleMouseOut = () => {
      setInteractive(false);
    };

    const handleVisibility = () => {
      if (!document.hidden) start();
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseout', handleMouseOut, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseout', handleMouseOut);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={glowRef}
      aria-hidden="true"
      className="fixed left-0 top-0 h-[300px] w-[300px] rounded-full pointer-events-none"
      style={{
        zIndex: 9999,
        // Posición inicial fuera de pantalla; después la escribe render() vía ref.
        transform: `translate3d(${OFFSCREEN - HALF_SIZE}px, ${OFFSCREEN - HALF_SIZE}px, 0)`,
        opacity: 1,
        // Mismo degradado que antes. Sin mix-blend-mode: el blend de pantalla completa era caro
        // y, sobre fondo oscuro, el alfa normal da un resultado prácticamente igual.
        background: 'radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, rgba(99, 102, 241, 0.08) 35%, transparent 70%)',
        willChange: 'transform',
        transition: 'opacity 180ms ease',
      }}
    />
  );
};

export default CursorGlow;
