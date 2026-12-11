import React, { useEffect, useRef, useState } from 'react';
import { isMobileDevice } from '../utils/deviceDetection';

const interactiveSelector = 'a, button, input, textarea, select, [role="button"], [data-interactive="true"]';

const CursorGlow: React.FC = () => {
  const glowRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const targetRef = useRef({ x: -200, y: -200 });
  const currentRef = useRef({ x: -200, y: -200 });
  const [isInteractive, setIsInteractive] = useState(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (isMobileDevice()) return;

    setEnabled(true);

    const animate = () => {
      currentRef.current.x += (targetRef.current.x - currentRef.current.x) * 0.12;
      currentRef.current.y += (targetRef.current.y - currentRef.current.y) * 0.12;

      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${currentRef.current.x - 150}px, ${currentRef.current.y - 150}px, 0)`;
      }

      frameRef.current = requestAnimationFrame(animate);
    };

    const handleMouseMove = (event: MouseEvent) => {
      targetRef.current = { x: event.clientX, y: event.clientY };
      setIsInteractive(Boolean((event.target as Element | null)?.closest(interactiveSelector)));
    };

    const handleMouseOut = () => {
      setIsInteractive(false);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseout', handleMouseOut);
    frameRef.current = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseout', handleMouseOut);
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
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
        opacity: isInteractive ? 0.05 : 1,
        background: 'radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, rgba(99, 102, 241, 0.08) 35%, transparent 70%)',
        mixBlendMode: 'screen',
        willChange: 'transform, opacity',
        transition: 'opacity 180ms ease',
      }}
    />
  );
};

export default CursorGlow;
