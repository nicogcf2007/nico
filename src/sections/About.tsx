import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Plus } from 'lucide-react';
import SectionHeading, { MaskedWords } from '../components/SectionHeading';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { CAPABILITY_COLORS, emitCapability } from '../utils/stack';
import { TRAJECTORY_ACCENT } from '../utils/planets';

/** Punto de la línea de tiempo: estado apagado / encendido (el color es el de los satélites). */
const setDotLit = (dot: HTMLElement, lit: boolean) => {
  dot.style.backgroundColor = lit ? TRAJECTORY_ACCENT : '#07060f';
  dot.style.boxShadow = lit ? `0 0 0 4px ${TRAJECTORY_ACCENT}22, 0 0 18px ${TRAJECTORY_ACCENT}` : 'none';
};

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Título de bloque dentro de la sección: serif itálico con una línea del color de su parada. */
const BlockTitle: React.FC<{ text: string; color: string }> = ({ text, color }) => (
  <header data-depth="0.6" data-reveal className="flex items-center gap-5">
    <h3 className="shrink-0 font-serif text-3xl italic leading-none text-white md:text-[2.6rem]">{text}</h3>
    <span aria-hidden="true" className="h-px flex-1" style={{ background: `linear-gradient(90deg, ${color}88, transparent)` }} />
  </header>
);

/** Tareas de cada empleo: plegadas por defecto (la ficha muestra solo lo esencial). */
const JobDetails: React.FC<{ items: readonly string[]; show: string; hide: string }> = ({ items, show, hide }) => {
  const [open, setOpen] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    if (first.current) {
      first.current = false;
      return;
    }
    if (prefersReducedMotion()) {
      gsap.set(body, { height: open ? 'auto' : 0, opacity: open ? 1 : 0 });
      return;
    }
    gsap.to(body, { height: open ? 'auto' : 0, opacity: open ? 1 : 0, duration: 0.6, ease: 'power3.inOut' });
  }, [open]);

  return (
    <div className="mt-5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group inline-flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-text-secondary transition-colors hover:text-white"
      >
        <span
          className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 transition-[transform,border-color] duration-500 group-hover:border-white/40"
          style={{ transform: open ? 'rotate(45deg)' : 'none' }}
        >
          <Plus size={12} />
        </span>
        {open ? hide : show}
      </button>
      <div ref={bodyRef} className="overflow-hidden" style={{ height: 0, opacity: 0 }}>
        <ul className="space-y-2.5 pt-4 text-[15px] leading-relaxed text-text-secondary">
          {items.map((item) => (
            <li key={item} className="flex gap-3">
              <span aria-hidden="true" className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-white/40" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

const About: React.FC = () => {
  const { t, language } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLOListElement>(null);
  const [activeGroup, setActiveGroup] = useState(0);
  const [hoverGroup, setHoverGroup] = useState(-1);
  useReveal(sectionRef, [language]);

  // Lo que hago: la capacidad que pasa por el centro de la pantalla se enciende (la cámara vuela hasta ella).
  // Experiencia: línea de tiempo con progreso y puntos que se encienden.
  useEffect(() => {
    const timeline = timelineRef.current;
    const progress = progressRef.current;
    const stack = stackRef.current;
    if (!timeline || !progress || !stack) return;

    gsap.registerPlugin(ScrollTrigger);
    const rows = gsap.utils.toArray<HTMLElement>('[data-timeline-row]', timeline);
    const dots = rows.map((row) => row.querySelector<HTMLElement>('[data-timeline-dot]'));
    const stackRows = gsap.utils.toArray<HTMLElement>('[data-stack-row]', stack);

    const ctx = gsap.context(() => {
      stackRows.forEach((row, g) => {
        ScrollTrigger.create({
          trigger: row,
          start: 'top center',
          end: 'bottom center',
          onToggle: (self) => self.isActive && setActiveGroup(g),
        });
      });

      if (prefersReducedMotion()) {
        gsap.set(progress, { scaleY: 1 });
        dots.forEach((dot) => dot && setDotLit(dot, true));
        return;
      }

      // Cada capacidad entra deslizándose tras su línea de color
      stackRows.forEach((row) => {
        const line = row.querySelector<HTMLElement>('[data-stack-line]');
        const name = row.querySelector<HTMLElement>('[data-stack-name]');
        const tl = gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 88%', once: true } });
        if (line) tl.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: 1.3, ease: 'power3.inOut', transformOrigin: 'left center' }, 0);
        if (name) tl.fromTo(name, { x: -28, opacity: 0, filter: 'blur(8px)' }, { x: 0, opacity: 1, filter: 'blur(0px)', duration: 1.1, ease: 'expo.out', clearProps: 'filter' }, 0.1);
      });

      gsap.fromTo(
        progress,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          transformOrigin: 'top center',
          scrollTrigger: { trigger: timeline, start: 'top center', end: 'bottom center', scrub: true },
        }
      );

      dots.forEach((dot, index) => {
        if (!dot) return;
        ScrollTrigger.create({
          trigger: rows[index],
          start: 'top center',
          onEnter: () => setDotLit(dot, true),
          onLeaveBack: () => setDotLit(dot, false),
        });
      });
    });

    return () => ctx.revert();
  }, [language]);

  const capabilities = t.ui.capabilities;
  const experience = t.about.experienceDetails;
  const lit = hoverGroup >= 0 ? hoverGroup : activeGroup;
  const [s0, s1] = t.ui.aboutStatement;

  return (
    <section ref={sectionRef} id="about" className="relative py-24 md:py-36">
      <div className="section-shell">
        {/* Parada: el Sol. Una frase; el dato de experiencia va pequeño debajo */}
        <div data-cam="sun" className="relative isolate lg:max-w-[56%]">
          <div aria-hidden="true" className="scrim" />
          <SectionHeading title={t.ui.aboutHeading} />
          <p data-reveal-words className="mt-10 max-w-2xl text-balance text-[clamp(1.75rem,3.4vw,2.9rem)] font-light leading-[1.12] tracking-[-0.01em] text-white/80">
            <MaskedWords text={s0} /> <MaskedWords text={s1} className="font-serif italic text-white" />
          </p>
          <p data-reveal data-reveal-delay="0.2" className="mt-8 max-w-md text-[15px] leading-relaxed text-text-secondary">
            {t.ui.aboutNote}
          </p>
        </div>

        {/* Parada: el cinturón. Cada capacidad es un cúmulo de asteroides con nombre */}
        <div data-cam="belt" data-cam-hold className="relative isolate mt-32 md:mt-44 lg:max-w-[46%]">
          <div aria-hidden="true" className="scrim" />
          <BlockTitle text={t.ui.capabilitiesTitle} color="#c4b5fd" />
          <ol
            ref={stackRef}
            className="mt-[24svh] lg:mt-[18svh]"
            onMouseLeave={() => {
              setHoverGroup(-1);
              emitCapability(null);
            }}
          >
            {capabilities.map((name, g) => {
              const on = lit === g;
              const color = CAPABILITY_COLORS[g % CAPABILITY_COLORS.length];
              return (
                <li
                  key={name}
                  data-track
                  data-stack-row
                  onMouseEnter={() => {
                    setHoverGroup(g);
                    emitCapability(g);
                  }}
                  className="relative flex min-h-[26svh] cursor-default flex-col justify-center py-6 lg:min-h-[19svh]"
                >
                  <span
                    data-stack-line
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-px transition-opacity duration-700"
                    style={{ background: `linear-gradient(90deg, ${color}, transparent 70%)`, opacity: on ? 0.9 : 0.2 }}
                  />
                  <div data-stack-name className="flex items-center gap-4">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full transition-[opacity,box-shadow] duration-500"
                      style={{ backgroundColor: color, opacity: on ? 1 : 0.35, boxShadow: on ? `0 0 0 4px ${color}22, 0 0 16px ${color}` : 'none' }}
                    />
                    <h4
                      className="text-[clamp(1.8rem,4.2vw,3.3rem)] font-semibold leading-[1.02] tracking-[-0.035em] transition-[color,transform,text-shadow] duration-700 ease-out"
                      style={{
                        color: on ? '#fff' : 'rgba(255,255,255,0.2)',
                        transform: on ? 'translateX(0.5rem)' : 'none',
                        textShadow: on ? `0 0 40px ${color}77` : 'none',
                      }}
                    >
                      {name}
                    </h4>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Parada: el planeta propio. Cada empleo es uno de sus satélites; la guía une satélite y fila */}
        <div data-cam="trajectory" data-cam-hold className="relative isolate mt-32 md:mt-44 lg:max-w-[50%]">
          <div aria-hidden="true" className="scrim" />
          <BlockTitle text={t.ui.journeyTitle} color={TRAJECTORY_ACCENT} />
          <div ref={timelineRef} className="relative mt-8">
            <div aria-hidden="true" className="fade-line-y pointer-events-none absolute bottom-0 left-0 top-0" />
            <div
              ref={progressRef}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 top-0 w-px"
              style={{ background: `linear-gradient(to bottom, ${TRAJECTORY_ACCENT}, #a5f3fc)` }}
            />

            {experience.map((job, index) => (
              <React.Fragment key={job.role}>
                {/* Móvil: hueco para ver el satélite antes de cada empleo */}
                {index > 0 && <div aria-hidden="true" className="h-[30vh] lg:hidden" />}
                <div data-reveal data-track data-timeline-row className="group relative py-10 pl-8 md:pl-12">
                  <span
                    data-timeline-dot
                    aria-hidden="true"
                    className="absolute left-0 top-[2.85rem] h-3 w-3 -translate-x-1/2 rounded-full border transition-all duration-500"
                    style={{ borderColor: `${TRAJECTORY_ACCENT}88`, backgroundColor: '#07060f' }}
                  />
                  <p className="flex items-center gap-x-3 font-mono text-[11px] tracking-[0.14em] text-text-secondary">
                    <span className="whitespace-nowrap">{job.date}</span>
                    {/* Ancla de la guía hacia el satélite (a la derecha, mirando a la escena) */}
                    <span aria-hidden="true" className="ml-auto flex flex-1 items-center gap-0 pl-3">
                      <span className="h-px flex-1 bg-gradient-to-l from-orange-300/80 to-transparent" />
                      <span
                        data-anchor
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: TRAJECTORY_ACCENT, boxShadow: `0 0 0 4px ${TRAJECTORY_ACCENT}22, 0 0 14px ${TRAJECTORY_ACCENT}` }}
                      />
                    </span>
                  </p>
                  <h4 className="mt-4 text-[1.9rem] font-semibold leading-[1.02] tracking-[-0.03em] text-white md:text-[2.6rem]">{job.role}</h4>
                  <p className="accent-serif mt-1.5 text-xl md:text-2xl" style={{ color: TRAJECTORY_ACCENT }}>
                    {job.company}
                  </p>
                  <JobDetails items={job.responsibilities} show={t.ui.showDetails} hide={t.ui.hideDetails} />
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
