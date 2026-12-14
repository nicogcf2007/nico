'use client';

import React, { lazy, Suspense, useEffect, useState } from 'react';
import { LanguageProvider } from '../contexts/LanguageContext';
import Navigator from '../sections/Navigator';
import Hero from '../sections/Hero';
import Projects from '../sections/Projects';
import About from '../sections/About';
import Education from '../sections/Education';
import Contact from '../sections/Contact';
import Footer from '../sections/Footer';
import CursorGlow from './CursorGlow';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const Cosmos = lazy(() => import('./Cosmos'));

function MainContent() {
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

  return (
    <>
      {showCosmos && (
        <Suspense fallback={null}>
          <Cosmos />
        </Suspense>
      )}
      <Navigator />
      <CursorGlow />
      <main className="relative">
        <Hero />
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
