'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, Github, Lock, Play } from 'lucide-react';
import { getProjects, Project } from '../utils/projects';
import { PLANETS, planetSide, TourState } from '../utils/planets';
import { emitTour } from '../utils/tourBus';
import { VideoPopup, ImagePopup } from '../components/PopUps';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { getImagePath } from '../utils/imagePaths';
import { spotlightMove } from '../utils/spotlight';
import SectionHeading from '../components/SectionHeading';
import SolarSystem from '../components/SolarSystem';
import MagneticWrapper from '../components/MagneticWrapper';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

type LenisWindow = Window & {
  lenis?: { scrollTo: (target: Element | number, options?: { offset?: number; duration?: number }) => void };
};

// Mitad del tamaño del cursor contextual (h-20 w-20)
const CURSOR_HALF = 40;
// Fundido de la escena en el borde superior e inferior del escenario
const STAGE_MASK = 'linear-gradient(to bottom, transparent, #000 12%, #000 88%, transparent)';
// Color del punto de la vista general en el índice orbital
const OVERVIEW_COLOR = '#a5b4fc';

const planetFor = (index: number) => PLANETS[index % PLANETS.length];
const moonCount = (project: Project) => Math.min(6, project.technologies.length);

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/** Centra el paso en la pantalla (si es más alto que la ventana, alinea su inicio). */
const scrollToStep = (el: HTMLElement) => {
  const lenis = (window as LenisWindow).lenis;
  const offset = el.offsetHeight < window.innerHeight ? (el.offsetHeight - window.innerHeight) / 2 : 0;
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.6 });
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: 'smooth' });
};

const hostOf = (project: Project) => {
  if (project.demoUrl) {
    try {
      return new URL(project.demoUrl).host.replace(/^www\./, '');
    } catch {
      /* noop */
    }
  }
  return `${project.title.toLowerCase().replace(/\s+/g, '-')}.app`;
};

/* ------------------------------------------------------------------ */
/* Lectura de telemetría (HUD inferior izquierdo)                     */
/* ------------------------------------------------------------------ */
const TourReadout: React.FC<{ text: string; stepKey: number }> = ({ text, stepKey }) => {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      el,
      { opacity: 0, y: 6, filter: 'blur(6px)' },
      { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.6, ease: 'power2.out', clearProps: 'filter' }
    );
  }, [stepKey]);

  return <p ref={ref} className="eyebrow whitespace-nowrap">{text}</p>;
};

/* ------------------------------------------------------------------ */
/* Índice orbital (HUD derecho, lg+)                                  */
/* ------------------------------------------------------------------ */
interface OrbitStopProps {
  code?: string;
  label: string;
  color: string;
  isActive: boolean;
  onClick: () => void;
}

const OrbitStop: React.FC<OrbitStopProps> = ({ code, label, color, isActive, onClick }) => (
  <li>
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={isActive ? 'step' : undefined}
      className="group pointer-events-auto flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-light"
    >
      <span
        className={`flex items-baseline gap-2 whitespace-nowrap transition-all duration-500 ${
          isActive
            ? 'translate-x-0 opacity-100'
            : 'translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100'
        }`}
      >
        {code && (
          <span className="font-mono text-[11px] tracking-[0.12em]" style={{ color }}>
            {code}
          </span>
        )}
        <span className="max-w-0 overflow-hidden text-sm text-white opacity-0 transition-all duration-500 group-hover:max-w-[12rem] group-hover:opacity-100 group-focus-visible:max-w-[12rem] group-focus-visible:opacity-100">
          {label}
        </span>
      </span>
      <span
        className={`block h-2.5 w-2.5 rounded-full transition-all duration-500 ${isActive ? 'scale-150' : 'scale-100 opacity-70'}`}
        style={{ backgroundColor: color, boxShadow: isActive ? `0 0 14px 3px ${color}` : 'none' }}
      />
    </button>
  </li>
);

/* ------------------------------------------------------------------ */
/* Tarjeta de proyecto (aparece junto a su planeta)                   */
/* ------------------------------------------------------------------ */
interface ProjectCardProps {
  project: Project;
  index: number;
  total: number;
  onImage: (src: string) => void;
  onVideo: (src: string) => void;
}

const ProjectCard: React.FC<ProjectCardProps> = ({ project, index, total, onImage, onVideo }) => {
  const { t, language } = useLanguage();
  const planet = planetFor(index);
  // La tarjeta va en el lado opuesto al planeta enfocado
  const cardSide = planetSide(index) === 'left' ? 'right' : 'left';
  const cardRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);

  // Inclinación 3D sutil siguiendo el cursor
  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(1200px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
    el.style.setProperty('--mx', `${(x + 0.5) * 100}%`);
    el.style.setProperty('--my', `${(y + 0.5) * 100}%`);
  };
  const handleLeave = () => {
    if (frameRef.current) frameRef.current.style.transform = '';
  };

  // Entrada: la tarjeta desliza desde su lado y se enfoca; sus elementos aparecen en cascada
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const step = (card.closest('[data-step]') as HTMLElement | null) ?? card;
    const items = gsap.utils.toArray<HTMLElement>('[data-card-item]', card);
    const fromX = cardSide === 'left' ? -60 : 60;

    const ctx = gsap.context(() => {
      gsap.set(card, { opacity: 0, x: fromX, filter: 'blur(10px)' });
      gsap.set(items, { opacity: 0, y: 18 });
      gsap
        .timeline({ scrollTrigger: { trigger: step, start: 'top 70%', once: true } })
        .to(card, { opacity: 1, x: 0, filter: 'blur(0px)', duration: 1.2, ease: 'expo.out', clearProps: 'filter' })
        .to(items, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06 }, 0.25);
    }, card);

    return () => ctx.revert();
  }, [cardSide]);

  // Cursor contextual "Ver / View" (solo dispositivos con puntero fino)
  useEffect(() => {
    const button = buttonRef.current;
    const cursor = cursorRef.current;
    if (!button || !cursor) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    const xTo = gsap.quickTo(cursor, 'x', { duration: 0.5, ease: 'power3' });
    const yTo = gsap.quickTo(cursor, 'y', { duration: 0.5, ease: 'power3' });
    const place = (e: MouseEvent) => {
      const r = button.getBoundingClientRect();
      return { x: e.clientX - r.left - CURSOR_HALF, y: e.clientY - r.top - CURSOR_HALF };
    };
    const onEnter = (e: MouseEvent) => {
      const p = place(e);
      gsap.set(cursor, { x: p.x, y: p.y });
      gsap.to(cursor, { scale: 1, duration: 0.45, ease: 'back.out(1.6)', overwrite: true });
    };
    const onMove = (e: MouseEvent) => {
      const p = place(e);
      xTo(p.x);
      yTo(p.y);
    };
    const onLeave = () => {
      gsap.to(cursor, { scale: 0, duration: 0.3, ease: 'power2.in', overwrite: true });
    };

    cursor.style.display = 'flex';
    gsap.set(cursor, { scale: 0 });
    button.addEventListener('mouseenter', onEnter);
    button.addEventListener('mousemove', onMove);
    button.addEventListener('mouseleave', onLeave);

    return () => {
      button.removeEventListener('mouseenter', onEnter);
      button.removeEventListener('mousemove', onMove);
      button.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <article
      ref={cardRef}
      className="group/row glass relative overflow-hidden rounded-3xl bg-ink/60 p-5 backdrop-blur-xl md:p-8"
      style={{
        borderTopColor: planet.accent,
        boxShadow: `0 -1px 28px -8px ${planet.accent}99, 0 40px 120px -40px rgba(0,0,0,0.9)`,
      }}
    >
      <p data-card-item className="font-mono text-xs text-text-secondary">
        <span style={{ color: planet.accent }}>{String(index + 1).padStart(2, '0')}</span>
        <span className="mx-2 text-white/20">/</span>
        {String(total).padStart(2, '0')}
        <span className="mx-2 text-white/20">·</span>
        {planet.tag[language]}
      </p>

      <h3
        data-card-item
        className="mt-2 text-2xl font-semibold tracking-tight text-white transition-colors duration-300 group-hover/row:text-accent-light md:text-4xl"
      >
        {project.title}
      </h3>

      <p data-card-item className="mt-3 text-sm leading-relaxed text-text-secondary md:mt-4 md:text-[15px]">
        <span className="md:hidden">{project.shortDescription}</span>
        <span className="hidden md:inline">{project.description}</span>
      </p>

      {/* Vista previa en marco de navegador */}
      <div data-card-item className="mt-4 md:mt-5">
        <div
          ref={frameRef}
          onMouseMove={(e) => {
            spotlightMove(e);
            handleMove(e);
          }}
          onMouseLeave={handleLeave}
          className="spotlight relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0d0c1d]/90 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] transition-transform duration-300 ease-out will-change-transform"
        >
          <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-2.5">
            <div className="flex gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            </div>
            <div className="mx-auto flex max-w-[60%] items-center gap-2 truncate rounded-md bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-text-secondary">
              <Lock size={10} className="shrink-0 opacity-60" />
              <span className="truncate">{hostOf(project)}</span>
            </div>
            <span className="w-[42px]" />
          </div>

          <button
            ref={buttonRef}
            type="button"
            onClick={() => onImage(project.image)}
            className="group/img relative block aspect-[16/7] w-full overflow-hidden md:aspect-[16/9] lg:aspect-[16/7.5]"
            aria-label={`${t.projects.clickToEnlarge}: ${project.title}`}
          >
            <img
              src={getImagePath(project.image)}
              alt={project.title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-top transition-transform duration-[1.2s] ease-out group-hover/img:scale-[1.04]"
            />
            {/* Brillo que sigue al cursor */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover/row:opacity-100"
              style={{ background: 'radial-gradient(500px circle at var(--mx,50%) var(--my,50%), rgba(165,180,252,0.14), transparent 45%)' }}
            />
            {/* Cursor contextual: solo visible con puntero fino (se muestra desde el efecto) */}
            <span
              ref={cursorRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 z-10 hidden h-20 w-20 items-center justify-center rounded-full bg-white font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-ink shadow-[0_10px_40px_-10px_rgba(0,0,0,0.6)]"
            >
              {language === 'en' ? 'View' : 'Ver'}
            </span>
          </button>
        </div>
      </div>

      {/* Lunas: las tecnologías orbitan el planeta */}
      <div data-card-item className="mt-5">
        <p className="eyebrow">{t.ui.tourMoonsStack}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {project.technologies.map((tech) => (
            <li key={tech} className="chip">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: planet.accent, boxShadow: `0 0 8px ${planet.accent}` }}
              />
              {tech}
            </li>
          ))}
        </ul>
      </div>

      <div data-card-item className="mt-5 flex flex-wrap items-center gap-3 md:mt-7">
        {project.demoUrl && (
          <MagneticWrapper strength={10}>
            <a href={project.demoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-glow group">
              {t.projects.demo}
              <ArrowUpRight size={16} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </MagneticWrapper>
        )}
        {project.videoUrl && (
          <MagneticWrapper strength={10}>
            <button onClick={() => onVideo(project.videoUrl!)} className={`btn ${project.demoUrl ? 'btn-ghost' : 'btn-primary'}`}>
              <Play size={15} />
              {t.projects.video}
            </button>
          </MagneticWrapper>
        )}
        {project.codeUrl ? (
          <MagneticWrapper strength={10}>
            <a href={project.codeUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
              <Github size={16} />
              {t.projects.code}
            </a>
          </MagneticWrapper>
        ) : (
          <span className="inline-flex items-center gap-2 px-2 font-mono text-xs text-text-secondary/70" title={t.projects.error}>
            <Lock size={13} />
            {t.ui.privateCode}
          </span>
        )}
      </div>
    </article>
  );
};

/* ------------------------------------------------------------------ */
/* Sección: recorrido planetario guiado por scroll                    */
/* ------------------------------------------------------------------ */
const Projects: React.FC = () => {
  const { t, language } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const tourWrapRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const tourRef = useRef<TourState>({ stop: 0 });
  const activeRef = useRef(-1);
  const projects = useMemo(() => getProjects(language), [language]);
  const [active, setActive] = useState(-1);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  useReveal(sectionRef, [language]);

  // Scroll -> stop: interpola el centro de la ventana entre los centros de los pasos
  useEffect(() => {
    const wrap = tourWrapRef.current;
    if (!wrap) return;

    let centres: number[] = [];
    let wrapTop = 0;

    // Centros de cada paso medidos desde el inicio del contenedor (se cachean al refrescar)
    const measure = () => {
      wrapTop = wrap.getBoundingClientRect().top + window.scrollY;
      centres = Array.from(wrap.querySelectorAll<HTMLElement>('[data-step]')).map((el) => {
        const r = el.getBoundingClientRect();
        return r.top + window.scrollY - wrapTop + r.height / 2;
      });
    };

    const update = () => {
      const last = centres.length - 1;
      if (last < 1) return;

      const vc = window.scrollY - wrapTop + window.innerHeight / 2;
      let value: number;
      if (vc <= centres[0]) {
        value = 0;
      } else if (vc >= centres[last]) {
        value = last;
      } else {
        let j = 0;
        while (j < last - 1 && vc >= centres[j + 1]) j++;
        value = j + (vc - centres[j]) / (centres[j + 1] - centres[j]);
      }

      // Pasos: 0 = intro (vista general), i + 1 = proyecto i, último = vista general final
      const k = Math.floor(value);
      const stop = k + smoothstep(0.22, 0.78, value - k);
      tourRef.current.stop = stop;

      const rounded = Math.round(stop);
      const nextActive = rounded >= 1 && rounded <= projects.length ? rounded - 1 : -1;
      // Avisa al resto de la app (fondo estelar, navegación)
      const rect = wrap.getBoundingClientRect();
      emitTour({
        active: nextActive,
        accent: nextActive >= 0 ? planetFor(nextActive).accent : null,
        travel: Math.min(1, Math.abs(stop - rounded) * 2),
        inTour: rect.top < window.innerHeight * 0.5 && rect.bottom > window.innerHeight * 0.5,
      });
      if (nextActive !== activeRef.current) {
        activeRef.current = nextActive;
        setActive(nextActive);
      }
    };

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: wrap,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: update,
        onToggle: (self) => {
          if (!self.isActive) emitTour({ active: -1, accent: null, travel: 0, inTour: false });
        },
        onRefresh: () => {
          measure();
          update();
        },
      });
    }, wrap);

    measure();
    update();
    return () => {
      ctx.revert();
      emitTour({ active: -1, accent: null, travel: 0, inTour: false });
    };
  }, [projects.length]);

  const goToProject = (index: number) => {
    const el = document.getElementById(`project-${projects[index]?.id}`);
    if (el) scrollToStep(el);
  };

  const goToOverview = () => {
    if (introRef.current) scrollToStep(introRef.current);
  };

  const totalMoons = projects.reduce((sum, p) => sum + moonCount(p), 0);
  const telemetry =
    active < 0 || !projects[active]
      ? `${t.ui.tourSystem} · ${projects.length} ${t.ui.tourPlanets} · ${totalMoons} ${t.ui.tourMoons}`
      : `${t.ui.tourOrbit} ${String(active + 1).padStart(2, '0')} · ${planetFor(active).orbit.toFixed(1)} ${t.ui.tourAu} · ${moonCount(projects[active])} ${t.ui.tourMoons}`;

  return (
    <section ref={sectionRef} id="projects" className="relative">
      <div className="section-shell pt-24 md:pt-36">
        <SectionHeading
          index="01"
          label={t.nav.projects}
          title={t.ui.projectsHeading}
          intro={t.ui.projectsIntro}
          className="mb-4 md:mb-6"
        />
      </div>

      <div ref={tourWrapRef} className="relative">
        {/* Escenario fijo: la escena 3D y el HUD */}
        <div className="sticky top-0 h-[100svh] w-full overflow-hidden" style={{ maskImage: STAGE_MASK, WebkitMaskImage: STAGE_MASK }}>
          <SolarSystem projects={projects} tour={tourRef} language={language} onSelect={goToProject} />

          <nav
            aria-label={t.ui.tourNav}
            className="pointer-events-none absolute right-5 top-1/2 z-20 hidden -translate-y-1/2 lg:block xl:right-8"
          >
            <div className="fade-line-y absolute bottom-2 right-[4.5px] top-2" />
            <ul className="relative flex flex-col items-end gap-6">
              <OrbitStop label={t.ui.tourOverview} color={OVERVIEW_COLOR} isActive={active < 0} onClick={goToOverview} />
              {projects.map((project, i) => (
                <OrbitStop
                  key={project.id}
                  code={String(i + 1).padStart(2, '0')}
                  label={project.title}
                  color={planetFor(i).accent}
                  isActive={active === i}
                  onClick={() => goToProject(i)}
                />
              ))}
            </ul>
          </nav>

          <div className="pointer-events-none absolute left-5 right-5 top-20 z-20 lg:bottom-8 lg:left-8 lg:right-auto lg:top-auto">
            <TourReadout text={telemetry} stepKey={active} />
          </div>
        </div>

        {/* Pasos del recorrido, superpuestos al escenario */}
        <div className="pointer-events-none relative z-10 -mt-[100svh]">
          <div ref={introRef} data-step className="relative h-[100svh]">
            <p className="eyebrow absolute inset-x-5 bottom-24 text-center md:bottom-16">{t.ui.tourHint}</p>
          </div>

          {projects.map((project, index) => (
            <div
              key={project.id}
              id={`project-${project.id}`}
              data-step
              className="relative flex min-h-[100svh] items-end pb-6 lg:items-center lg:pb-0"
            >
              <div className="section-shell w-full">
                <div
                  className={`pointer-events-auto w-full lg:w-[46%] ${planetSide(index) === 'left' ? 'lg:ml-auto' : 'lg:mr-auto'}`}
                >
                  <ProjectCard project={project} index={index} total={projects.length} onImage={setImageUrl} onVideo={setVideoUrl} />
                </div>
              </div>
            </div>
          ))}

          <div data-step className="h-[70svh]" />
        </div>
      </div>

      {videoUrl && <VideoPopup isOpen videoUrl={videoUrl} onClose={() => setVideoUrl(null)} />}
      {imageUrl && <ImagePopup isOpen imageUrl={imageUrl} onClose={() => setImageUrl(null)} />}
    </section>
  );
};

export default Projects;
