'use client';

import React, { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Github, Lock, Maximize2, Play } from 'lucide-react';
import { getProjects, Project } from '../utils/projects';
import { VideoPopup, ImagePopup } from '../components/PopUps';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { getImagePath } from '../utils/imagePaths';
import SectionHeading from '../components/SectionHeading';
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

interface ProjectRowProps {
  project: Project;
  index: number;
  total: number;
  onImage: (src: string) => void;
  onVideo: (src: string) => void;
}

const ProjectRow: React.FC<ProjectRowProps> = ({ project, index, total, onImage, onVideo }) => {
  const { t } = useLanguage();
  const reversed = index % 2 === 1;
  const frameRef = useRef<HTMLDivElement>(null);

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

  return (
    <article className="group/row grid items-center gap-10 border-t border-white/[0.08] py-16 md:py-24 lg:grid-cols-12 lg:gap-14">
      {/* Vista previa */}
      <div data-reveal className={`lg:col-span-7 ${reversed ? 'lg:order-2' : ''}`}>
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-accent/25 via-fuchsia-500/10 to-star/10 opacity-0 blur-3xl transition-opacity duration-700 group-hover/row:opacity-100"
          />
          <div
            ref={frameRef}
            onMouseMove={handleMove}
            onMouseLeave={handleLeave}
            className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0d0c1d]/90 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] transition-transform duration-300 ease-out will-change-transform"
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
              type="button"
              onClick={() => onImage(project.image)}
              className="group/img relative block aspect-[16/10] w-full overflow-hidden"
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
              <span className="absolute bottom-4 right-4 inline-flex h-9 w-9 translate-y-2 items-center justify-center rounded-full bg-black/50 text-white opacity-0 backdrop-blur-md transition-all duration-300 group-hover/img:translate-y-0 group-hover/img:opacity-100">
                <Maximize2 size={15} />
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Contenido */}
      <div className={`lg:col-span-5 ${reversed ? 'lg:order-1' : ''}`}>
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

        <ul data-reveal className="mt-6 flex flex-wrap gap-2">
          {project.technologies.map((tech) => (
            <li key={tech} className="chip">{tech}</li>
          ))}
        </ul>

        <div data-reveal className="mt-8 flex flex-wrap items-center gap-3">
          {project.demoUrl && (
            <MagneticWrapper strength={10}>
              <a href={project.demoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary group">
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

  return (
    <section ref={sectionRef} id="projects" className="relative py-24 md:py-36">
      <div className="section-shell">
        <SectionHeading
          index="01"
          label={t.nav.projects}
          title={t.ui.projectsHeading}
          intro={t.ui.projectsIntro}
          className="mb-10 md:mb-16"
        />

        <div className="border-b border-white/[0.08]">
          {projects.map((project, index) => (
            <ProjectRow
              key={project.id}
              project={project}
              index={index}
              total={projects.length}
              onImage={setImageUrl}
              onVideo={setVideoUrl}
            />
          ))}
        </div>
      </div>

      {videoUrl && <VideoPopup isOpen videoUrl={videoUrl} onClose={() => setVideoUrl(null)} />}
      {imageUrl && <ImagePopup isOpen imageUrl={imageUrl} onClose={() => setImageUrl(null)} />}
    </section>
  );
};

export default Projects;
