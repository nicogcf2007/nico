'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLanguage } from '../hooks/useLanguage';
import { getAssetPath } from '../utils/imagePaths';
import socialLinks from '../utils/contacts';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

type LenisLike = { scrollTo: (target: Element | number, options?: object) => void; stop?: () => void; start?: () => void };
const getLenis = () => (window as Window & { lenis?: LenisLike }).lenis;

const SECTIONS = ['projects', 'about', 'education', 'contact'] as const;
type SectionId = (typeof SECTIONS)[number];
const socialLabels = ['GitHub', 'LinkedIn', 'Email', 'WhatsApp'];

/**
 * Cabecera del viaje: sin cápsula. Nombre a la izquierda, secciones en el centro con un punto
 * luminoso que se desliza hasta la activa (toma la luz de la parada: --scene-light) e idioma + CV
 * a la derecha. En móvil, un menú a pantalla completa. Oculta durante la bienvenida.
 */
const Navigator: React.FC = () => {
  const { t, language, setLanguage } = useLanguage();
  const [inWelcome, setInWelcome] = useState(true);
  const [active, setActive] = useState<SectionId | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dot, setDot] = useState({ x: 0, visible: false });
  const linksRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Partial<Record<SectionId, HTMLAnchorElement | null>>>({});
  const menuRef = useRef<HTMLDivElement>(null);

  const labels: Record<SectionId, string> = {
    projects: t.nav.projects,
    about: t.nav.about,
    education: t.nav.education,
    contact: t.nav.contact,
  };

  const goTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.4, easing: (x: number) => 1 - Math.pow(1 - x, 4) });
    else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Sección activa y estado de bienvenida
  useEffect(() => {
    const triggers = SECTIONS.map((id) =>
      ScrollTrigger.create({
        trigger: `#${id}`,
        start: 'top center',
        end: 'bottom center',
        onToggle: (self) => {
          if (self.isActive) setActive(id);
          else setActive((cur) => (cur === id ? null : cur));
        },
      })
    );
    const onScroll = () => setInWelcome(window.scrollY < window.innerHeight * 0.55);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      triggers.forEach((tr) => tr.kill());
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Punto deslizante bajo el enlace activo
  const measure = useCallback(() => {
    const box = linksRef.current;
    const el = active ? linkRefs.current[active] : null;
    if (!box || !el) {
      setDot((d) => (d.visible ? { ...d, visible: false } : d));
      return;
    }
    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setDot({ x: r.left - b.left + r.width / 2, visible: true });
  }, [active]);

  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, language]);

  // Menú móvil: entrada escalonada y scroll bloqueado mientras está abierto
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const lenis = getLenis();
    if (!menuOpen) {
      lenis?.start?.();
      return;
    }
    lenis?.stop?.();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tween = gsap.fromTo(
      menu.querySelectorAll('[data-menu-item]'),
      { yPercent: 60, opacity: 0, filter: 'blur(6px)' },
      { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 0.8, ease: 'expo.out', stagger: 0.06, delay: 0.08 }
    );
    return () => {
      tween.kill();
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const toggleLanguage = () => setLanguage(language === 'es' ? 'en' : 'es');
  const hidden = inWelcome && !menuOpen;

  const LangToggle = ({ className = '' }: { className?: string }) => (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label={language === 'es' ? t.nav.switchToEnglish : t.nav.switchToSpanish}
      className={`font-mono text-[11px] uppercase tracking-[0.2em] text-white/50 transition-colors hover:text-white ${className}`}
    >
      <span className={language === 'es' ? 'text-white' : ''}>ES</span>
      <span className="mx-1.5 text-white/25">/</span>
      <span className={language === 'en' ? 'text-white' : ''}>EN</span>
    </button>
  );

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-[opacity,transform] duration-700 ease-out ${
          hidden ? 'pointer-events-none -translate-y-4 opacity-0' : 'translate-y-0 opacity-100'
        }`}
        aria-hidden={hidden || undefined}
      >
        {/* Fundido superior en vez de barra: el espacio sigue viéndose detrás */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-28"
          style={{ background: 'linear-gradient(to bottom, rgba(4,5,11,0.82), rgba(4,5,11,0.4) 55%, transparent)' }}
        />
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-5 sm:px-8 md:h-20 lg:px-12">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              goTo('inicio');
            }}
            className="group flex items-center gap-2.5 text-left"
            aria-label={t.footer.backToTop}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full transition-transform duration-500 group-hover:scale-150"
              style={{ background: 'var(--scene-light, #a5b4fc)', boxShadow: '0 0 10px var(--scene-light, #a5b4fc)' }}
            />
            <span className="font-serif text-[1.35rem] italic leading-none text-white md:text-2xl">{t.ui.name}</span>
          </button>

          {/* Escritorio: secciones con punto deslizante */}
          <nav aria-label="Principal" className="hidden md:block">
            <div ref={linksRef} className="relative flex items-center gap-1">
              {SECTIONS.map((id) => (
                <a
                  key={id}
                  ref={(el) => {
                    linkRefs.current[id] = el;
                  }}
                  href={`#${id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    goTo(id);
                  }}
                  aria-current={active === id ? 'true' : undefined}
                  className={`relative px-4 py-2 font-mono text-[11px] uppercase tracking-[0.2em] transition-colors duration-300 ${
                    active === id ? 'text-white' : 'text-white/45 hover:text-white/85'
                  }`}
                >
                  {labels[id]}
                </a>
              ))}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-1 left-0 h-[5px] w-[5px] -translate-x-1/2 rounded-full transition-[transform,opacity,background-color,box-shadow] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)]"
                style={{
                  transform: `translateX(${dot.x}px) translateX(-50%)`,
                  opacity: dot.visible ? 1 : 0,
                  background: 'var(--scene-light, #a5b4fc)',
                  boxShadow: '0 0 12px 2px var(--scene-light, #a5b4fc)',
                }}
              />
            </div>
          </nav>

          <div className="hidden items-center gap-6 md:flex">
            <LangToggle />
            <a
              href={getAssetPath('/cv.pdf')}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] py-1.5 pl-4 pr-2.5 font-mono text-[11px] uppercase tracking-[0.2em] text-white/80 backdrop-blur-md transition-colors hover:border-white/35 hover:text-white"
            >
              CV
              <ArrowUpRight size={14} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </div>

          {/* Móvil: idioma y menú */}
          <div className="flex items-center gap-4 md:hidden">
            <LangToggle />
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? t.projects.closeButton : 'Menu'}
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] backdrop-blur-md"
            >
              <span
                className="absolute h-px w-4 bg-white transition-transform duration-500"
                style={{ transform: menuOpen ? 'rotate(45deg)' : 'translateY(-3px)' }}
              />
              <span
                className="absolute h-px w-4 bg-white transition-transform duration-500"
                style={{ transform: menuOpen ? 'rotate(-45deg)' : 'translateY(3px)' }}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Menú móvil a pantalla completa */}
      <div
        id="mobile-menu"
        ref={menuRef}
        className={`fixed inset-0 z-30 flex flex-col justify-between bg-ink/85 px-6 pb-10 pt-28 backdrop-blur-xl transition-opacity duration-500 md:hidden ${
          menuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!menuOpen}
      >
        <nav aria-label="Principal">
          <ul className="space-y-2">
            {SECTIONS.map((id) => (
              <li key={id} className="overflow-hidden">
                <a
                  data-menu-item
                  href={`#${id}`}
                  tabIndex={menuOpen ? 0 : -1}
                  onClick={(e) => {
                    e.preventDefault();
                    setMenuOpen(false);
                    goTo(id);
                  }}
                  className={`flex items-center gap-4 py-1 text-[2.6rem] font-semibold leading-tight tracking-[-0.035em] ${
                    active === id ? 'text-white' : 'text-white/55'
                  }`}
                >
                  {labels[id]}
                  {active === id && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ background: 'var(--scene-light, #a5b4fc)', boxShadow: '0 0 12px var(--scene-light, #a5b4fc)' }}
                    />
                  )}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div data-menu-item className="flex items-center justify-between">
          <a
            href={getAssetPath('/cv.pdf')}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={menuOpen ? 0 : -1}
            className="btn btn-primary px-5 py-2.5"
          >
            CV
            <ArrowUpRight size={16} />
          </a>
          <div className="flex items-center gap-2">
            {socialLinks.map(([href, icon], index) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={menuOpen ? 0 : -1}
                aria-label={socialLabels[index]}
                className="icon-btn [&_svg]:h-[18px] [&_svg]:w-[18px]"
              >
                {icon}
              </a>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export default Navigator;
