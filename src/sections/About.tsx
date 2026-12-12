import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SectionHeading from '../components/SectionHeading';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { STACK, emitTech, shortName } from '../utils/stack';
import { TRAJECTORY_ACCENT } from '../utils/planets';

const pad = (value: number) => String(value).padStart(2, '0');

/** Punto de la línea de tiempo: estado apagado / encendido (el color es el del cometa). */
const setDotLit = (dot: HTMLElement, lit: boolean) => {
  dot.style.backgroundColor = lit ? TRAJECTORY_ACCENT : '#07060f';
  dot.style.boxShadow = lit ? `0 0 0 4px ${TRAJECTORY_ACCENT}22, 0 0 18px ${TRAJECTORY_ACCENT}` : 'none';
};

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Subtítulo de bloque: etiqueta + línea + nota que explica qué representa en la escena. */
const SubHeading: React.FC<{ label: string; hint: string; color: string }> = ({ label, hint, color }) => (
  <header data-depth="0.6">
    <div data-reveal className="flex items-center gap-4">
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}` }} />
      <p className="eyebrow shrink-0 text-white/80">{label}</p>
      <span className="h-px flex-1" style={{ background: `linear-gradient(90deg, ${color}66, transparent)` }} />
    </div>
    <p data-reveal data-reveal-delay="0.08" className="mt-4 max-w-md text-sm leading-relaxed text-text-secondary">
      {hint}
    </p>
  </header>
);

const About: React.FC = () => {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const bioRef = useRef<HTMLParagraphElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLOListElement>(null);
  useReveal(sectionRef);

  // Bio palabra a palabra (scrub), stack que se enciende fila a fila y línea de tiempo con progreso.
  useEffect(() => {
    const bio = bioRef.current;
    const timeline = timelineRef.current;
    const progress = progressRef.current;
    const stack = stackRef.current;
    if (!bio || !timeline || !progress || !stack) return;

    gsap.registerPlugin(ScrollTrigger);
    const words = bio.querySelectorAll<HTMLElement>('[data-bio-word]');
    const rows = gsap.utils.toArray<HTMLElement>('[data-timeline-row]', timeline);
    const dots = rows.map((row) => row.querySelector<HTMLElement>('[data-timeline-dot]'));
    const stackRows = gsap.utils.toArray<HTMLElement>('[data-stack-row]', stack);

    if (prefersReducedMotion()) {
      gsap.set(words, { opacity: 1 });
      gsap.set(progress, { scaleY: 1 });
      dots.forEach((dot) => dot && setDotLit(dot, true));
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        words,
        { opacity: 0.15 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.1,
          scrollTrigger: { trigger: bio, start: 'top 80%', end: 'bottom 60%', scrub: true },
        }
      );

      // Cada grupo del stack: su línea de color se dibuja y sus tecnologías entran en cascada
      stackRows.forEach((row) => {
        const line = row.querySelector<HTMLElement>('[data-stack-line]');
        const items = row.querySelectorAll<HTMLElement>('[data-stack-item]');
        const tl = gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 82%', once: true } });
        if (line) tl.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: 'power3.inOut', transformOrigin: 'left center' }, 0);
        tl.fromTo(
          items,
          { opacity: 0, y: 10, filter: 'blur(4px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.7, ease: 'power3.out', stagger: 0.045, clearProps: 'filter' },
          0.15
        );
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
  }, []);

  const groupTitles = t.about.skillCategories;
  const experience = t.about.experienceDetails;
  const bioWords = t.about.description.split(' ');

  return (
    <section ref={sectionRef} id="about" className="relative py-24 md:py-36">
      <div className="section-shell">
        {/* Parada: el Sol. Bio y datos a la izquierda; el Sol a la derecha */}
        <div data-cam="sun" className="relative isolate lg:max-w-[58%]">
          <SectionHeading index="02" label={t.nav.about} title={t.ui.aboutHeading} />

          <div data-reveal className="mt-14 grid gap-10 md:grid-cols-12">
            <p
              ref={bioRef}
              className="text-xl font-light leading-relaxed text-white/80 md:col-span-7 md:text-2xl"
              style={{ textShadow: '0 1px 12px rgba(7,6,15,0.85)' }}
            >
              {bioWords.map((word, index) => (
                <React.Fragment key={`${word}-${index}`}>
                  <span data-bio-word>{word}</span>{' '}
                </React.Fragment>
              ))}
            </p>
            <dl className="md:col-span-5">
              {t.ui.aboutFacts.map((fact, index) => (
                <React.Fragment key={fact.label}>
                  <div data-reveal data-reveal-delay={index * 0.08} className="py-4">
                    <dt className="eyebrow">{fact.label}</dt>
                    <dd className="mt-1.5 text-white">{fact.value}</dd>
                  </div>
                  <div data-reveal-line className="fade-line" />
                </React.Fragment>
              ))}
            </dl>
          </div>
        </div>

        {/* Parada: el cinturón. Cada tecnología es un asteroide; la cámara recorre los grupos al leerlos */}
        <div data-cam="belt" data-cam-hold className="relative isolate mt-28 md:mt-40 lg:max-w-[50%]">
          <div aria-hidden="true" className="scrim" />
          <SubHeading label={t.ui.stackTitle} hint={t.ui.stackHint} color="#c4b5fd" />
          <ol ref={stackRef} className="mt-10" onMouseLeave={() => emitTech(null)}>
            {STACK.map((group, g) => (
              <li
                key={group.key}
                data-track
                data-stack-row
                onMouseEnter={() => emitTech(`group:${g}`)}
                className="group/row relative py-6"
              >
                <span
                  data-stack-line
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-px"
                  style={{ background: `linear-gradient(90deg, ${group.color}aa, ${group.color}22 45%, transparent)` }}
                />
                <div className="flex items-baseline gap-4">
                  <span className="font-mono text-[11px] tracking-[0.18em]" style={{ color: group.color }}>
                    {pad(g + 1)}
                  </span>
                  <h3 className="text-lg font-medium text-white transition-transform duration-500 group-hover/row:translate-x-1 md:text-xl">
                    {groupTitles[group.key]}
                  </h3>
                  <span className="ml-auto font-mono text-[11px] text-text-secondary">{pad(group.skills.length)}</span>
                </div>
                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2.5 pl-9">
                  {group.skills.map((skill) => (
                    <li
                      key={skill}
                      data-stack-item
                      onMouseEnter={() => emitTech(skill)}
                      onMouseLeave={() => emitTech(`group:${g}`)}
                      className="group/tech flex cursor-default items-center gap-2 text-[15px] text-white/65 transition-colors duration-300 hover:text-white"
                    >
                      <span
                        aria-hidden="true"
                        className="h-1 w-1 shrink-0 rounded-full transition-transform duration-300 group-hover/tech:scale-[2.2]"
                        style={{ backgroundColor: group.color, boxShadow: `0 0 6px ${group.color}` }}
                      />
                      {skill}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
            {/* Habilidades blandas: no son rocas, viajan con la nave */}
            <li data-stack-row className="relative py-6">
              <span data-stack-line aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-white/40 via-white/10 to-transparent" />
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-[11px] tracking-[0.18em] text-white/60">{pad(STACK.length + 1)}</span>
                <h3 className="text-lg font-medium text-white md:text-xl">{groupTitles.softSkills}</h3>
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2.5 pl-9">
                {t.about.softSkillsList.map((skill) => (
                  <li key={skill} data-stack-item className="flex items-center gap-2 text-[15px] text-white/65">
                    <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-white/60" />
                    {skill}
                  </li>
                ))}
              </ul>
            </li>
          </ol>
        </div>

        {/* Parada: la trayectoria. Cada empleo es un punto de la órbita del cometa; la guía une punto y fila */}
        <div data-cam="trajectory" data-cam-hold className="relative isolate mt-28 md:mt-40 lg:max-w-[58%]">
          <div aria-hidden="true" className="scrim" />
          <SubHeading label={t.ui.journeyTitle} hint={t.ui.journeyHint} color={TRAJECTORY_ACCENT} />
          <div ref={timelineRef} className="relative mt-10">
            <div aria-hidden="true" className="fade-line-y pointer-events-none absolute bottom-0 left-0 top-0" />
            <div
              ref={progressRef}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 top-0 w-px"
              style={{ background: `linear-gradient(to bottom, ${TRAJECTORY_ACCENT}, #7dd3fc)` }}
            />

            {experience.map((job, index) => (
              <React.Fragment key={job.role}>
              {/* Móvil: hueco para ver el punto del cometa antes de cada empleo */}
              {index > 0 && <div aria-hidden="true" className="h-[30vh] lg:hidden" />}
              <div data-reveal data-track data-timeline-row className="group relative py-10 pl-8 md:pl-12">
                <span
                  data-timeline-dot
                  aria-hidden="true"
                  className="absolute left-0 top-[2.85rem] h-3 w-3 -translate-x-1/2 rounded-full border transition-all duration-500"
                  style={{ borderColor: `${TRAJECTORY_ACCENT}88`, backgroundColor: '#07060f' }}
                />
                <p className="flex flex-wrap items-center gap-x-3 font-mono text-[11px] uppercase tracking-[0.2em] text-text-secondary">
                  <span style={{ color: TRAJECTORY_ACCENT }}>{pad(index + 1)}</span>
                  <span aria-hidden="true" className="text-white/25">/</span>
                  <span className="normal-case tracking-[0.12em]">{job.date}</span>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span>{shortName(job.company)}</span>
                  {/* Ancla de la guía hacia el punto del cometa (a la derecha, mirando a la escena) */}
                  <span aria-hidden="true" className="ml-auto flex flex-1 items-center gap-0 pl-3">
                    <span className="h-px flex-1 bg-gradient-to-l from-orange-300/80 to-transparent" />
                    <span
                      data-anchor
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: TRAJECTORY_ACCENT, boxShadow: `0 0 0 4px ${TRAJECTORY_ACCENT}22, 0 0 14px ${TRAJECTORY_ACCENT}` }}
                    />
                  </span>
                </p>
                <h3 className="mt-4 text-2xl font-semibold text-white transition-colors duration-300 md:text-3xl">{job.role}</h3>
                <p className="accent-serif mt-1 text-xl" style={{ color: TRAJECTORY_ACCENT }}>
                  {job.company}
                </p>
                <ul className="mt-5 space-y-3 leading-relaxed text-text-secondary">
                  {job.responsibilities.map((responsibility) => (
                    <li key={responsibility} className="flex gap-3">
                      <span aria-hidden="true" className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-white/40" />
                      <span>{responsibility}</span>
                    </li>
                  ))}
                </ul>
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
