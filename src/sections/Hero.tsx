import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDownRight, Download } from 'lucide-react';
import socialLinks from '../utils/contacts';
import { useLanguage } from '../hooks/useLanguage';
import { getAssetPath } from '../utils/imagePaths';
import MagneticWrapper from '../components/MagneticWrapper';
import { StationChip } from '../components/SectionHeading';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

const socialLabels = ['GitHub', 'LinkedIn', 'Email', 'WhatsApp'];

const FIRST_NAME = 'Nicolas';
const LAST_NAME = 'Rivera';

const scrollToSection = (sectionId: string) => {
  const element = document.getElementById(sectionId);
  if (!element) return;
  const lenis = (window as any).lenis;
  if (lenis) {
    lenis.scrollTo(element, { duration: 1.1, easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
  } else {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

const Hero: React.FC = () => {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const taglineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const name = nameRef.current;
    const tagline = taglineRef.current;
    if (!section || !name || !tagline) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const desktop = window.matchMedia('(min-width: 768px)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;

    let setRotX: ((v: number) => void) | null = null;
    let setRotY: ((v: number) => void) | null = null;

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set('[data-hero], .hero-letter', { opacity: 1, y: 0, yPercent: 0, rotateX: 0, filter: 'none' });
        return;
      }

      // Entrada: letras del nombre + resto de bloques
      const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
      tl.fromTo(
        '.hero-letter',
        { yPercent: 120, rotateX: -80, opacity: 0, filter: 'blur(8px)' },
        { yPercent: 0, rotateX: 0, opacity: 1, filter: 'blur(0px)', duration: 1.4, ease: 'expo.out', stagger: 0.035 },
        0.5
      ).fromTo(
        '[data-hero]',
        { opacity: 0, y: 24, filter: 'blur(8px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1, stagger: 0.09 },
        '-=0.9'
      );

      // Parallax al hacer scroll (solo escritorio)
      if (desktop) {
        const scrollTrigger = { trigger: section, start: 'top top', end: 'bottom top', scrub: true };
        gsap.to(name, { yPercent: -25, opacity: 0.2, ease: 'none', scrollTrigger });
        gsap.to(tagline, { yPercent: -12, ease: 'none', scrollTrigger });
      }

      // Inclinación del nombre con el puntero (solo dispositivos de puntero fino)
      if (finePointer) {
        setRotX = gsap.quickTo(name, 'rotationX', { duration: 0.8, ease: 'power3.out' });
        setRotY = gsap.quickTo(name, 'rotationY', { duration: 0.8, ease: 'power3.out' });
      }
    }, section);

    const onMove = (e: PointerEvent) => {
      if (!setRotX || !setRotY) return;
      const rect = section.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      setRotY(nx * 8); // máx. ±4°
      setRotX(-ny * 6); // máx. ±3°
    };
    const onLeave = () => {
      setRotX?.(0);
      setRotY?.(0);
    };

    if (!reduced) {
      section.addEventListener('pointermove', onMove);
      section.addEventListener('pointerleave', onLeave);
    }

    return () => {
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
      ctx.revert();
    };
  }, []);

  const renderLetters = (word: string, shimmer: boolean) =>
    word.split('').map((letter, i) => (
      <span
        key={`${word}-${i}`}
        aria-hidden="true"
        className={`hero-letter inline-block will-change-transform${shimmer ? ' text-shimmer' : ''}`}
        style={shimmer ? { animationDelay: `${-i * 0.25}s` } : undefined}
      >
        {letter}
      </span>
    ));

  return (
    <section ref={sectionRef} id="inicio" data-cam="approach" className="relative flex min-h-[100svh] flex-col">
      <div className="section-shell flex flex-1 flex-col justify-center pb-8 pt-24 sm:pb-10 sm:pt-28">
        {/* Bloque de texto: en escritorio ocupa la mitad izquierda; la derecha queda libre para el sistema solar */}
        <div className="flex flex-col lg:max-w-[55%]">
          {/* Estado */}
          <div data-hero className="mb-8 flex flex-wrap items-center gap-3 opacity-0">
            <StationChip station={{ code: '01', name: t.ui.stationApproach, color: '#a5b4fc' }} />
            <span className="inline-flex items-center gap-2.5 rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-emerald-200/90">
              <span className="status-dot relative h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {t.ui.available}
            </span>
            <span className="eyebrow hidden sm:inline">{t.ui.location}</span>
          </div>

          {/* Nombre */}
          <div style={{ perspective: '1000px' }}>
            <h1
              ref={nameRef}
              aria-label={`${FIRST_NAME} ${LAST_NAME}`}
              className="text-[clamp(3.4rem,min(11vw,15svh),9.5rem)] font-semibold leading-[0.88] tracking-[-0.045em] text-white will-change-transform"
            >
              <span className="block overflow-hidden pb-[0.14em] pr-[0.1em]" aria-hidden="true">
                {renderLetters(FIRST_NAME, false)}
              </span>
              <span className="block overflow-hidden pb-[0.14em] pr-[0.1em]" aria-hidden="true">
                <span className="inline-block font-serif font-normal italic tracking-[-0.02em]">
                  {renderLetters(LAST_NAME, true)}
                </span>
              </span>
            </h1>
          </div>

          {/* Tagline */}
          <div ref={taglineRef} className="will-change-transform">
            <p
              data-hero
              className="mt-6 max-w-2xl text-balance text-xl font-light leading-relaxed text-white/70 opacity-0 md:text-2xl"
              style={{ textShadow: '0 1px 12px rgba(7,6,15,0.85)' }}
            >
              {t.ui.tagline[0]} <span className="font-serif text-[1.15em] italic text-white">{t.ui.tagline[1]}</span> {t.ui.tagline[2]}
            </p>
          </div>

          {/* Acciones */}
          <div data-hero className="mt-10 flex flex-wrap items-center gap-3 opacity-0">
            <MagneticWrapper strength={12}>
              <button onClick={() => scrollToSection('projects')} className="btn btn-primary btn-glow group px-6 py-3">
                {t.hero.viewProjects}
                <ArrowDownRight size={18} className="transition-transform duration-300 group-hover:rotate-[-45deg]" />
              </button>
            </MagneticWrapper>
            <MagneticWrapper strength={12}>
              <a href={getAssetPath('/cv.pdf')} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-6 py-3">
                <Download size={16} />
                {t.hero.downloadCV}
              </a>
            </MagneticWrapper>

            <span className="mx-2 hidden h-6 w-px bg-white/15 sm:block" />

            <div className="flex items-center gap-2">
              {socialLinks.map(([href, icon], index) => (
                <div key={href} className="group relative">
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={socialLabels[index]}
                    className="icon-btn [&_svg]:h-[18px] [&_svg]:w-[18px]"
                  >
                    {icon}
                  </a>
                  <span className="glass eyebrow pointer-events-none absolute -top-11 left-1/2 whitespace-nowrap rounded-full px-3 py-1.5 text-[10px] text-white/80 opacity-0 transition-all duration-300 -translate-x-1/2 translate-y-1 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100">
                    {socialLabels[index]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Barra inferior: datos + indicador de scroll (en el flujo, pegada abajo) */}
      <div className="mt-auto pb-6 sm:pb-8">
        <div className="section-shell">
          <div data-hero className="flex items-end justify-between gap-6 pt-6 opacity-0">
            <dl className="grid flex-1 grid-cols-2 gap-x-8 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-12">
              {t.ui.stats.map((stat, i) => (
                <div key={stat.label} className={i === 2 ? 'hidden sm:block' : ''}>
                  <dt className="font-mono text-sm text-white">{stat.value}</dt>
                  <dd className="mt-1 text-xs text-text-secondary">{stat.label}</dd>
                </div>
              ))}
            </dl>
            <button
              onClick={() => scrollToSection('projects')}
              className="group flex flex-col items-center gap-3 text-text-secondary transition-colors hover:text-white"
              aria-label={t.hero.scrollDown}
            >
              <span className="eyebrow [writing-mode:vertical-rl]">{t.ui.scroll}</span>
              <span className="relative h-10 w-px overflow-hidden bg-white/10">
                <span className="scroll-line absolute inset-0 bg-accent-light" />
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
