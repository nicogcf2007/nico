'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { Globe, FileText } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLanguage } from '../hooks/useLanguage';
import { getAssetPath } from '../utils/imagePaths';
import { getTourState, onTour, TourBusDetail } from '../utils/tourBus';
import MagneticWrapper from '../components/MagneticWrapper';
import Lenis from 'lenis';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

const Navigator: React.FC = () => {
  const { t, language, setLanguage } = useLanguage();
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('inicio');
  const [indicator, setIndicator] = useState({ left: 0, width: 0, visible: false });
  const [tour, setTour] = useState<{ active: number; accent: string | null; inTour: boolean }>({
    active: -1,
    accent: null,
    inTour: false,
  });
  const lastPlanetRef = useRef<{ active: number; accent: string }>({ active: 0, accent: '#a5b4fc' });
  const navRef = useRef<HTMLElement>(null);
  const backgroundRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const indicatorBoxRef = useRef<HTMLDivElement>(null);

  const scrollToSection = useCallback((sectionId: string) => {
    const lenis = (window as any).lenis;
    const element = document.getElementById(sectionId);
    if (lenis && element) {
      lenis.scrollTo(element, {
        offset: 0,
        duration: 0.8,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
      });
    } else if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  useEffect(() => {
    const sections = ['inicio', 'projects', 'about', 'education', 'contact'];
    const triggers = sections.map(id =>
      ScrollTrigger.create({
        trigger: `#${id}`,
        start: 'top center',
        end: 'bottom center',
        onToggle: self => self.isActive && setActiveSection(id),
      })
    );

    const navTrigger = ScrollTrigger.create({
      start: 'top -60',
      onUpdate: self => setIsScrolled(self.progress > 0),
    });

    return () => {
      triggers.forEach(trigger => trigger.kill());
      navTrigger.kill();
    };
  }, []);

  // Progreso de scroll de todo el documento (línea inferior de la píldora)
  useEffect(() => {
    const progressTrigger = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: self => {
        if (progressRef.current) {
          progressRef.current.style.transform = `scaleX(${self.progress})`;
        }
      },
    });

    return () => progressTrigger.kill();
  }, []);

  // Sincronización con el recorrido planetario de Projects (sin re-renderizar en cambios de travel)
  useEffect(() => {
    const sync = (detail: TourBusDetail) => {
      setTour((prev) =>
        prev.active === detail.active && prev.inTour === detail.inTour && prev.accent === detail.accent
          ? prev
          : { active: detail.active, accent: detail.accent, inTour: detail.inTour }
      );
    };
    sync(getTourState());
    return onTour(sync);
  }, []);

  // Indicador activo deslizante: mide el enlace activo
  const measureIndicator = useCallback(() => {
    const el = linkRefs.current[activeSection];
    if (!el) {
      setIndicator(prev => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    // offsetLeft es relativo al MagneticWrapper (posicionado): medir contra el contenedor
    const container = indicatorBoxRef.current;
    if (!container) return;
    const elRect = el.getBoundingClientRect();
    const boxRect = container.getBoundingClientRect();
    setIndicator({ left: elRect.left - boxRect.left, width: elRect.width, visible: true });
  }, [activeSection]);

  useEffect(() => {
    measureIndicator();
    window.addEventListener('resize', measureIndicator);
    document.fonts?.ready.then(measureIndicator);
    return () => window.removeEventListener('resize', measureIndicator);
  }, [measureIndicator, language, t]);

  const showPlanet = tour.inTour && tour.active >= 0;
  if (showPlanet) {
    lastPlanetRef.current = {
      active: tour.active,
      accent: tour.accent ?? lastPlanetRef.current.accent,
    };
  }
  const planetDisplay = lastPlanetRef.current;

  useEffect(() => {
    const raf = requestAnimationFrame(measureIndicator);
    const timer = setTimeout(measureIndicator, 320);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [showPlanet, tour.active, measureIndicator]);

  // Entrada del nav al cargar
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const tween = gsap.fromTo(
      nav,
      { y: -30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.9, delay: 0.3, ease: 'power3.out', clearProps: 'transform,opacity' }
    );

    return () => {
      tween.kill();
    };
  }, []);

  useEffect(() => {
    gsap.to(backgroundRef.current, {
      opacity: isScrolled ? 1 : 0,
      duration: 0.2,
      ease: 'power1.out',
    });
  }, [isScrolled]);

  const navigation = [
    { id: 'projects', label: t.nav.projects },
    { id: 'about', label: t.nav.about },
    { id: 'education', label: t.nav.education },
    { id: 'contact', label: t.nav.contact }
  ];

  return (
    <div className="flex fixed top-0 right-0 left-0 z-40 justify-center pt-2 px-2">
      <nav ref={navRef} className="relative flex items-center px-1 py-1 sm:py-1.5 space-x-1 rounded-full shadow-md">
        <div
          ref={backgroundRef}
          className="absolute inset-0 bg-ink/70 backdrop-blur-xl backdrop-saturate-150 rounded-full -z-20 border border-white/[0.08] shadow-[0_8px_32px_rgba(0,0,0,0.35)] opacity-0"
        >
          <div
            ref={progressRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 bottom-0 h-px origin-left rounded-full bg-gradient-to-r from-accent-light via-fuchsia-300 to-star transition-[background] duration-[600ms] ease-out"
            style={{
              transform: 'scaleX(0)',
              background: tour.inTour && tour.accent ? tour.accent : undefined,
            }}
          />
        </div>

        <div ref={indicatorBoxRef} className="relative flex items-center">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 rounded-full bg-accent/80 transition-[left,width,opacity] duration-500 ease-[cubic-bezier(0.65,0,0.35,1)]"
            style={{ left: indicator.left, width: indicator.width, opacity: indicator.visible ? 1 : 0 }}
          />

          <div className="flex items-center space-x-0 sm:space-x-1">
            {navigation.map((item) => (
              <MagneticWrapper key={item.id} className="inline-flex" strength={10}>
                <a
                  ref={el => { linkRefs.current[item.id] = el; }}
                  href={`#${item.id}`}
                  onClick={(e) => { e.preventDefault(); scrollToSection(item.id); }}
                  className={`relative inline-flex items-center px-1.5 sm:px-3 py-2 text-[12px] sm:text-sm rounded-full transition-colors duration-200 ${activeSection === item.id ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary'}`}
                >
                  {item.label}
                  {item.id === 'projects' && (
                    <span
                      aria-hidden="true"
                      onTransitionEnd={(e) => {
                        if (e.propertyName === 'max-width') measureIndicator();
                      }}
                      className={`inline-flex items-center overflow-hidden py-1.5 -my-1.5 transition-[max-width,opacity,margin] duration-300 ease-out ${
                        showPlanet ? 'max-w-[4rem] opacity-100 ml-0.5' : 'max-w-0 opacity-0 ml-0'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 pl-1 pr-1 -mr-1">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300"
                          style={{
                            backgroundColor: planetDisplay.accent,
                            boxShadow: `0 0 10px ${planetDisplay.accent}`,
                          }}
                        />
                        <span className="hidden sm:inline font-mono text-[10px] leading-none text-text-primary/80">
                          {String(planetDisplay.active + 1).padStart(2, '0')}
                        </span>
                      </span>
                    </span>
                  )}
                </a>
              </MagneticWrapper>
            ))}
          </div>
        </div>

        <div className="w-px h-6 bg-border mx-1" />

        <div className="flex items-center space-x-1">
          <a href={getAssetPath('/cv.pdf')} target="_blank" rel="noopener noreferrer" className="p-2 rounded-full text-text-secondary hover:text-text-primary transition-colors">
            <FileText size={16} />
          </a>
          <button onClick={() => setLanguage(language === 'es' ? 'en' : 'es')} className="p-2 rounded-full text-text-secondary hover:text-text-primary transition-colors">
            <Globe size={16} />
          </button>
        </div>
      </nav>
    </div>
  );
};

export default Navigator;
