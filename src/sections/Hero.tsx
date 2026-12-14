import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowDownRight, Download } from 'lucide-react';
import socialLinks from '../utils/contacts';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { getAssetPath } from '../utils/imagePaths';
import MagneticWrapper from '../components/MagneticWrapper';
import { MaskedWords } from '../components/SectionHeading';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

const socialLabels = ['GitHub', 'LinkedIn', 'Email', 'WhatsApp'];

type LenisWindow = Window & {
  lenis?: { scrollTo: (target: Element | number, options?: { offset?: number; duration?: number; easing?: (t: number) => number }) => void };
};

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Viaje largo y cinematográfico hasta la parada indicada (centrada en pantalla). */
const flyTo = (el: HTMLElement | null, duration = 3.2) => {
  if (!el) return;
  const lenis = (window as LenisWindow).lenis;
  const offset = el.offsetHeight < window.innerHeight ? (el.offsetHeight - window.innerHeight) / 2 : 0;
  if (lenis) lenis.scrollTo(el, { offset, duration, easing: easeInOutCubic });
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: 'smooth' });
};

/**
 * Inicio en dos paradas:
 *  1. Galaxia: "Bienvenido al universo de Nicolás". La cámara ve la galaxia entera desde fuera;
 *     al deslizar (o con "Iniciar el viaje") se zambulle hasta el sistema solar.
 *  2. Aproximación: el sistema a lo lejos y una sola frase de presentación con los datos clave.
 */
const Hero: React.FC = () => {
  const { t, language, setLanguage } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const galaxyRef = useRef<HTMLDivElement>(null);
  const welcomeRef = useRef<HTMLDivElement>(null);
  const approachRef = useRef<HTMLDivElement>(null);
  useReveal(approachRef, [language]);

  useEffect(() => {
    const section = sectionRef.current;
    const galaxy = galaxyRef.current;
    const welcome = welcomeRef.current;
    if (!section || !galaxy || !welcome) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set('[data-welcome], .welcome-letter', { opacity: 1, y: 0, yPercent: 0, filter: 'none' });
        return;
      }
      // Entrada: el título aparece letra a letra mientras la galaxia se enciende
      gsap
        .timeline({ delay: 0.5, defaults: { ease: 'expo.out' } })
        .fromTo('[data-welcome="kicker"]', { opacity: 0, y: 16, letterSpacing: '0.6em' }, { opacity: 1, y: 0, letterSpacing: '0.32em', duration: 1.6 }, 0)
        .fromTo(
          '.welcome-letter',
          { yPercent: 110, opacity: 0, rotateX: -70, filter: 'blur(10px)' },
          { yPercent: 0, opacity: 1, rotateX: 0, filter: 'blur(0px)', duration: 1.6, stagger: 0.045 },
          0.25
        )
        .fromTo('[data-welcome="rest"]', { opacity: 0, y: 18, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.2, stagger: 0.12 }, 1.1);

      // Al deslizar, el título se acerca y se disuelve: atravesamos el cartel hacia la galaxia
      gsap.to(welcome, {
        scale: 1.45,
        opacity: 0,
        filter: 'blur(10px)',
        ease: 'power1.in',
        scrollTrigger: { trigger: galaxy, start: 'top top', end: () => `+=${window.innerHeight * 0.62}`, scrub: true },
      });
    }, section);

    return () => ctx.revert();
  }, [language]);

  const [w0, w1] = t.ui.welcomeTitle;
  const accent = t.ui.welcomeAccent;
  const letters = (word: string) =>
    word.split('').map((ch, i) => (
      <span
        key={`${word}-${i}`}
        aria-hidden="true"
        className="welcome-letter inline-block will-change-transform"
      >
        {ch === ' ' ? ' ' : ch}
      </span>
    ));
  const line = (word: string, idx: 0 | 1) => (
    <span className="block overflow-hidden pb-[0.12em] pr-[0.08em]" aria-hidden="true">
      <span className={idx === accent ? 'welcome-name inline-block' : 'inline-block'}>
        {letters(word)}
      </span>
    </span>
  );

  return (
    <section ref={sectionRef} id="inicio" className="relative">
      {/* Parada 1: la galaxia */}
      <div ref={galaxyRef} data-cam="galaxy" className="relative h-[175svh]">
        <div className="sticky top-0 flex h-[100svh] flex-col items-center justify-center overflow-hidden px-5 pb-[18svh] text-center sm:pb-0">
          <button
            type="button"
            onClick={() => setLanguage(language === 'es' ? 'en' : 'es')}
            className="glass absolute right-4 top-4 z-10 rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-white/70 transition-colors hover:text-white sm:right-6 sm:top-6"
            aria-label={language === 'es' ? t.nav.switchToEnglish : t.nav.switchToSpanish}
          >
            <span className={language === 'es' ? 'text-white' : ''}>ES</span>
            <span className="mx-1.5 text-white/25">/</span>
            <span className={language === 'en' ? 'text-white' : ''}>EN</span>
          </button>

          <div ref={welcomeRef} className="relative flex flex-col items-center will-change-transform">
            {/* Penumbra tras el título: el nombre se lee aunque caiga sobre el núcleo brillante */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-[18%] -inset-y-[28%] -z-10"
              style={{ background: 'radial-gradient(closest-side, rgba(4,5,11,0.62), rgba(4,5,11,0.3) 55%, transparent)' }}
            />
            <p data-welcome="kicker" className="font-mono text-[11px] uppercase tracking-[0.32em] text-white/70 opacity-0 sm:text-xs">
              {t.ui.welcomeKicker}
            </p>
            <div style={{ perspective: '900px' }}>
              <h1
                aria-label={`${t.ui.welcomeKicker} ${w0} ${w1}`}
                className="mt-5 text-[clamp(3.1rem,min(15vw,17svh),10.5rem)] font-semibold leading-[0.9] tracking-[-0.045em] text-white"
                style={{ textShadow: '0 0 60px rgba(4,5,11,0.55)' }}
              >
                {line(w0, 0)}
                {line(w1, 1)}
              </h1>
            </div>
            <div data-welcome="rest" className="mt-14 opacity-0">
              <MagneticWrapper strength={14}>
                <button type="button" onClick={() => flyTo(approachRef.current, 3.4)} className="journey-btn group">
                  <span aria-hidden="true" className="journey-btn-ring" />
                  <span className="relative">{t.ui.welcomeStart}</span>
                  <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink transition-transform duration-500 group-hover:translate-y-0.5">
                    <ArrowDown size={15} />
                  </span>
                </button>
              </MagneticWrapper>
            </div>
          </div>

          <div data-welcome="rest" className="pointer-events-none absolute inset-x-0 bottom-7 flex flex-col items-center gap-3 opacity-0">
            <span className="eyebrow">{t.ui.scroll}</span>
            <span className="relative h-10 w-px overflow-hidden bg-white/10">
              <span className="scroll-line absolute inset-0 bg-accent-light" />
            </span>
          </div>
        </div>
      </div>

      {/* Parada 2: aproximación al sistema */}
      <div ref={approachRef} data-cam="approach" className="relative flex min-h-[100svh] items-start pb-16 pt-28 lg:items-center lg:py-0">
        <div className="section-shell">
          <div className="relative isolate lg:max-w-[56%]">
            <div aria-hidden="true" className="scrim" />
            <p data-reveal className="eyebrow flex flex-wrap items-center gap-x-3 gap-y-1">
              <span aria-hidden="true" className="hidden h-px w-10 bg-gradient-to-r from-accent-light/80 to-transparent sm:block" />
              <span className="text-white/80">{t.ui.name}</span>
              <span aria-hidden="true" className="text-white/20">/</span>
              {t.hero.role}
            </p>
            <h2 data-reveal-words className="mt-6 text-balance text-[clamp(2.2rem,4.6vw,4.1rem)] font-semibold leading-[1.02] tracking-tight text-white">
              <MaskedWords text={t.ui.tagline[0]} /> <MaskedWords text={t.ui.tagline[1]} className="font-serif font-normal italic text-shimmer pr-[0.06em]" />{' '}
              <MaskedWords text={t.ui.tagline[2]} className="text-white/55" />
            </h2>

            <div data-reveal data-reveal-delay="0.25" className="mt-12 flex flex-wrap items-center gap-3">
              <MagneticWrapper strength={12}>
                <button onClick={() => flyTo(document.getElementById('projects-overview'), 2.4)} className="btn btn-primary btn-glow group px-6 py-3">
                  {t.hero.viewProjects}
                  <ArrowDownRight size={18} className="transition-transform duration-300 group-hover:rotate-[-45deg]" />
                </button>
              </MagneticWrapper>
              <MagneticWrapper strength={12}>
                <a href={getAssetPath('/cv.pdf')} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-6 py-3">
                  <Download size={16} />
                  CV
                </a>
              </MagneticWrapper>
              <span className="mx-1 hidden h-6 w-px bg-white/15 sm:block" />
              <div className="flex items-center gap-2">
                {socialLinks.map(([href, icon], index) => (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={socialLabels[index]}
                    title={socialLabels[index]}
                    className="icon-btn [&_svg]:h-[18px] [&_svg]:w-[18px]"
                  >
                    {icon}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
