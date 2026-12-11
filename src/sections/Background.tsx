'use client';

import React, { useEffect, useRef, useState, lazy, Suspense } from 'react';
import gsap from 'gsap';

const ThreeJSParticles = lazy(() => import('../components/ThreeJSParticles'));

interface ThreeJSProps {
    mousePosition: { x: number; y: number };
    scrollProgress: number;
}

/**
 * Fondo fijo: degradado base + escena Three.js (estrellas y nebulosa).
 * Solo suaviza mouse y scroll y se los pasa a la escena por ref (sin re-renders).
 * Las nebulosas CSS con blur se eliminaron: se recortaban en su caja y dejaban bordes rectos.
 */
const Background = () => {
    const [mounted, setMounted] = useState(false);
    const threeJsPropsRef = useRef<ThreeJSProps>({ mousePosition: { x: 0, y: 0 }, scrollProgress: 0 });

    useEffect(() => {
        setMounted(true);
        const target = { x: 0, y: 0, scroll: 0 };
        const props = threeJsPropsRef.current;

        const handleMouseMove = (e: MouseEvent) => {
            target.x = (e.clientX / window.innerWidth) * 2 - 1;
            target.y = (e.clientY / window.innerHeight) * 2 - 1;
        };
        const handleScroll = () => {
            const max = document.documentElement.scrollHeight - window.innerHeight;
            target.scroll = max > 0 ? window.scrollY / max : 0;
        };
        handleScroll();

        window.addEventListener('mousemove', handleMouseMove, { passive: true });
        window.addEventListener('scroll', handleScroll, { passive: true });

        const ticker = () => {
            const k = 0.08;
            props.mousePosition.x += (target.x - props.mousePosition.x) * k;
            props.mousePosition.y += (target.y - props.mousePosition.y) * k;
            props.scrollProgress += (target.scroll - props.scrollProgress) * k;
        };
        gsap.ticker.add(ticker);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('scroll', handleScroll);
            gsap.ticker.remove(ticker);
        };
    }, []);

    return (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
            {/* Degradado base radial (sin bordes ni transformaciones) */}
            <div
                className="absolute inset-0"
                style={{
                    background:
                        'radial-gradient(120% 90% at 70% 10%, #1b1650 0%, #0d0b26 45%, #07060f 80%)',
                }}
            />
            {mounted && (
                <Suspense fallback={null}>
                    <div className="absolute inset-0">
                        <ThreeJSParticles propsRef={threeJsPropsRef} />
                    </div>
                </Suspense>
            )}
            {/* Viñeta suave para dar profundidad y legibilidad */}
            <div
                className="absolute inset-0"
                style={{ background: 'radial-gradient(140% 100% at 50% 40%, transparent 55%, rgba(4,3,10,0.7) 100%)' }}
            />
        </div>
    );
};

export default Background;
