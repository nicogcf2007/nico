'use client';

import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { LanguageProvider } from '../contexts/LanguageContext';
import { useLanguage } from '../hooks/useLanguage';
import { getAssetPath } from '../utils/imagePaths';
import Navigator from '../sections/Navigator';
import Hero from '../sections/Hero';
import Projects from '../sections/Projects';
import About from '../sections/About';
import Education from '../sections/Education';
import Contact from '../sections/Contact';
import Footer from '../sections/Footer';
import CursorGlow from './CursorGlow';
import TechMarquee from './TechMarquee';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const Cosmos = lazy(() => import('./Cosmos'));

function MainContent() {
  const { t } = useLanguage();
  const logoRef = useRef<HTMLDivElement>(null);
  const [showCosmos, setShowCosmos] = useState(false);

  useEffect(() => setShowCosmos(true), []);

  // Profundidad: los encabezados [data-depth] se desplazan a otra velocidad que el resto (parallax suave)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(min-width: 768px)').matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-depth]').forEach((el) => {
        const k = Number(el.dataset.depth) || 1;
        gsap.fromTo(
          el,
          { y: 36 * k },
          { y: -36 * k, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } }
        );
      });
    });
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (logoRef.current) {
      gsap.fromTo(logoRef.current,
        { opacity: 0, scale: 0.5, rotate: -180 },
        {
          opacity: 1,
          scale: 1,
          rotate: 0,
          duration: 1.2,
          ease: 'back.out(1.7)',
          delay: 1.5
        }
      );
    }
  }, []);

  const scrollToTop = () => {
    const lenis = (window as any).lenis;
    if (lenis) {
      lenis.scrollTo(0, {
        duration: 0.8,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      <div ref={logoRef} className="fixed bottom-1 right-1 z-50" style={{ opacity: 0 }}>
        <button
          onClick={scrollToTop}
          className="group relative"
          aria-label={t.common.backToTop}
        >
          <div className="p-1 relative w-10 h-10 rounded-full overflow-hidden border-2 border-border group-hover:border-border-accent transition-all duration-300 transform group-hover:scale-110 shadow-lg">
            <img 
              src={getAssetPath('/logo.png')} 
              alt="NRD Logo"
              className="w-full h-full object-cover"
              width={48}
              height={48}
            />
            <div className="absolute inset-0 bg-border-accent/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
          </div>
          <div className="absolute inset-0 rounded-full bg-border-accent/20 blur-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 -z-10"></div>
        </button>
      </div>

      {showCosmos && (
        <Suspense fallback={null}>
          <Cosmos />
        </Suspense>
      )}
      <Navigator />
      <CursorGlow />
      <main className="relative">
        <Hero />
        <TechMarquee />
        <Projects />
        <About />
        <Education />
        <Contact />
      </main>
      <Footer />
    </>
  );
}

export default function PageContent() {
  return (
    <LanguageProvider>
      <MainContent />
    </LanguageProvider>
  );
}
