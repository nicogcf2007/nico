'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowUpRight, Github, Lock, Play } from 'lucide-react';
import { getProjects, Project } from '../utils/projects';
import { VideoPopup, ImagePopup } from '../components/PopUps';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { getImagePath } from '../utils/imagePaths';
import { spotlightMove } from '../utils/spotlight';
import SectionHeading from '../components/SectionHeading';
import SolarSystem from '../components/SolarSystem';
import MagneticWrapper from '../components/MagneticWrapper';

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

// Mitad del tamaño del cursor contextual (h-20 w-20)
const CURSOR_HALF = 40;

interface ProjectRowProps {
  project: Project;
  index: number;
  total: number;
  onImage: (src: string) => void;
  onVideo: (src: string) => void;
}

const ProjectRow: React.FC<ProjectRowProps> = ({ project, index, total, onImage, onVideo }) => {
  const { t, language } = useLanguage();
  const reversed = index % 2 === 1;
  const articleRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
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

  useEffect(() => {
    const article = articleRef.current;
    const frame = frameRef.current;
    const button = buttonRef.current;
    const layer = layerRef.current;
    const bigNumber = numberRef.current;
    const cursor = cursorRef.current;
    if (!article || !frame || !button || !layer || !bigNumber || !cursor) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      // Barrido de revelado del marco + zoom de la imagen
      gsap.fromTo(
        frame,
        { clipPath: 'inset(0 0 100% 0 round 16px)' },
        {
          clipPath: 'inset(0 0 0% 0 round 16px)',
          duration: 1.4,
          ease: 'expo.inOut',
          clearProps: 'clipPath',
          scrollTrigger: { trigger: frame, start: 'top 85%', once: true },
        }
      );
      gsap.fromTo(
        layer,
        { scale: 1.25 },
        {
          scale: 1,
          duration: 1.4,
          ease: 'expo.inOut',
          scrollTrigger: { trigger: frame, start: 'top 85%', once: true },
        }
      );

      // Parallax de la imagen y del número decorativo mientras la fila cruza la pantalla
      gsap.fromTo(
        layer,
        { yPercent: -6 },
        {
          yPercent: 6,
          ease: 'none',
          scrollTrigger: { trigger: article, start: 'top bottom', end: 'bottom top', scrub: true },
        }
      );
      gsap.fromTo(
        bigNumber,
        { y: 60 },
        {
          y: -60,
          ease: 'none',
          scrollTrigger: { trigger: article, start: 'top bottom', end: 'bottom top', scrub: true },
        }
      );
    }, article);

    // Cursor contextual (solo dispositivos con puntero fino)
    const fine = window.matchMedia('(pointer: fine)').matches;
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
    if (fine) {
      cursor.style.display = 'flex';
      gsap.set(cursor, { scale: 0 });
      button.addEventListener('mouseenter', onEnter);
      button.addEventListener('mousemove', onMove);
      button.addEventListener('mouseleave', onLeave);
    }

    return () => {
      ctx.revert();
      button.removeEventListener('mouseenter', onEnter);
      button.removeEventListener('mousemove', onMove);
      button.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <article
      ref={articleRef}
      id={`project-${project.id}`}
      className="group/row grid items-center gap-10 overflow-hidden py-16 md:py-24 lg:grid-cols-12 lg:gap-14"
    >
      {/* Vista previa */}
      <div className={`lg:col-span-7 ${reversed ? 'lg:order-2' : ''}`}>
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-accent/25 via-fuchsia-500/10 to-star/10 opacity-0 blur-3xl transition-opacity duration-700 group-hover/row:opacity-100"
          />
          <div
            ref={frameRef}
            onMouseMove={(e) => {
              spotlightMove(e);
              handleMove(e);
            }}
            onMouseLeave={handleLeave}
            className="spotlight relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0d0c1d]/90 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] transition-transform duration-300 ease-out will-change-transform"
          >
            {/* Barra de navegador */}
            <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3">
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
              className="group/img relative block aspect-[16/10] w-full overflow-hidden"
              aria-label={`${t.projects.clickToEnlarge}: ${project.title}`}
            >
              {/* Capa con overscan para que el parallax no deje huecos */}
              <div ref={layerRef} className="absolute inset-x-0 -top-[8%] h-[116%]">
                <img
                  src={getImagePath(project.image)}
                  alt={project.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-top transition-transform duration-[1.2s] ease-out group-hover/img:scale-[1.04]"
                />
              </div>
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
      </div>

      {/* Contenido */}
      <div className={`relative isolate lg:col-span-5 ${reversed ? 'lg:order-1' : ''}`}>
        {/* Número decorativo tras el texto */}
        <span
          ref={numberRef}
          aria-hidden="true"
          className={`pointer-events-none absolute -top-10 -z-10 select-none text-[9rem] font-semibold leading-none md:text-[12rem] ${reversed ? 'left-0' : 'right-0'}`}
          style={{ color: 'transparent', WebkitTextStroke: '1px rgba(165,180,252,0.18)' }}
        >
          {String(index + 1).padStart(2, '0')}
        </span>

        <p data-reveal className="font-mono text-xs text-text-secondary">
          <span className="text-accent-light">{String(index + 1).padStart(2, '0')}</span>
          <span className="mx-2 text-white/20">/</span>
          {String(total).padStart(2, '0')}
        </p>
        <h3 data-reveal className="mt-4 text-3xl font-semibold tracking-tight text-white transition-colors duration-300 group-hover/row:text-accent-light md:text-4xl">
          {project.title}
        </h3>
        <p data-reveal className="mt-5 leading-relaxed text-text-secondary">
          {project.description}
        </p>

        <ul className="mt-6 flex flex-wrap gap-2">
          {project.technologies.map((tech, i) => (
            <li key={tech} data-reveal data-reveal-delay={(0.03 * i).toFixed(2)} className="chip">
              {tech}
            </li>
          ))}
        </ul>

        <div data-reveal className="mt-8 flex flex-wrap items-center gap-3">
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
      </div>
    </article>
  );
};

const Projects: React.FC = () => {
  const { t, language } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const projects = useMemo(() => getProjects(language), [language]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  useReveal(sectionRef, [language]);

  const goToProject = (index: number) => {
    const el = document.getElementById(`project-${projects[index]?.id}`);
    if (!el) return;
    const lenis = (window as unknown as { lenis?: { scrollTo: (t: Element, o?: object) => void } }).lenis;
    if (lenis) lenis.scrollTo(el, { offset: -40, duration: 1.4 });
    else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section ref={sectionRef} id="projects" className="relative py-24 md:py-36">
      <div className="section-shell">
        <SectionHeading
          index="01"
          label={t.nav.projects}
          title={t.ui.projectsHeading}
          intro={t.ui.projectsIntro}
          className="mb-4 md:mb-6"
        />
      </div>

      <SolarSystem
        projects={projects}
        onSelect={goToProject}
        hint={language === 'es' ? 'Toca un planeta para explorarlo' : 'Tap a planet to explore it'}
      />

      <div className="section-shell">

        <div>
          {projects.map((project, index) => (
            <React.Fragment key={project.id}>
              <ProjectRow
                project={project}
                index={index}
                total={projects.length}
                onImage={setImageUrl}
                onVideo={setVideoUrl}
              />
              <div data-reveal-line className="fade-line" />
            </React.Fragment>
          ))}
        </div>
      </div>

      {videoUrl && <VideoPopup isOpen videoUrl={videoUrl} onClose={() => setVideoUrl(null)} />}
      {imageUrl && <ImagePopup isOpen imageUrl={imageUrl} onClose={() => setImageUrl(null)} />}
    </section>
  );
};

export default Projects;
