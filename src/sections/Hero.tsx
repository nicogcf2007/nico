import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ArrowDownRight, Download } from 'lucide-react';
import socialLinks from '../utils/contacts';
import { useLanguage } from '../hooks/useLanguage';
import { getAssetPath } from '../utils/imagePaths';
import MagneticWrapper from '../components/MagneticWrapper';

const socialLabels = ['GitHub', 'LinkedIn', 'Email', 'WhatsApp'];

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

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set('[data-hero], .hero-word', { opacity: 1, y: 0, yPercent: 0, filter: 'none' });
        return;
      }
      const tl = gsap.timeline({ defaults: { ease: 'power4.out' }, delay: 0.2 });
      tl.fromTo('.hero-word', { yPercent: 110 }, { yPercent: 0, duration: 1.2, stagger: 0.08 })
        .fromTo(
          '[data-hero]',
          { opacity: 0, y: 24, filter: 'blur(8px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1, stagger: 0.09 },
          '-=0.8'
        );
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} id="inicio" className="relative flex min-h-[100svh] flex-col">
      <div className="section-shell flex flex-1 flex-col justify-center pb-48 pt-28 sm:pb-40 sm:pt-32">
        {/* Estado */}
        <div data-hero className="mb-10 flex flex-wrap items-center gap-3 opacity-0">
          <span className="inline-flex items-center gap-2.5 rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-emerald-200/90 backdrop-blur-md">
            <span className="status-dot relative h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {t.ui.available}
          </span>
          <span className="eyebrow hidden sm:inline">{t.ui.location}</span>
        </div>

        {/* Nombre */}
        <h1 className="text-[clamp(3.4rem,11vw,9.5rem)] font-semibold leading-[0.88] tracking-[-0.045em] text-white">
          <span className="block overflow-hidden pb-[0.06em]">
            <span className="hero-word inline-block">Nicolas</span>
          </span>
          <span className="block overflow-hidden pb-[0.12em]">
            <span className="hero-word inline-block pr-[0.08em] font-serif font-normal italic tracking-[-0.02em] text-gradient">
              Rivera
            </span>
          </span>
        </h1>

        {/* Tagline */}
        <p data-hero className="mt-8 max-w-2xl text-balance text-xl font-light leading-relaxed text-white/70 opacity-0 md:text-2xl">
          {t.ui.tagline[0]} <span className="font-serif text-[1.15em] italic text-white">{t.ui.tagline[1]}</span> {t.ui.tagline[2]}
        </p>

        {/* Acciones */}
        <div data-hero className="mt-12 flex flex-wrap items-center gap-3 opacity-0">
          <MagneticWrapper strength={12}>
            <button onClick={() => scrollToSection('projects')} className="btn btn-primary group px-6 py-3">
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
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={socialLabels[index]}
                className="icon-btn [&_svg]:h-[18px] [&_svg]:w-[18px]"
              >
                {icon}
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Barra inferior: datos + indicador de scroll */}
      <div className="absolute inset-x-0 bottom-0">
        <div className="section-shell">
          <div data-hero className="flex items-end justify-between gap-6 border-t border-white/[0.08] py-6 opacity-0">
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
