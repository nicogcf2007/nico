import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BrainCircuit, Code, Database, Server, Smartphone, Wrench } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import SectionHeading from '../components/SectionHeading';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { spotlightMove } from '../utils/spotlight';

interface SkillGroup {
  title: string;
  icon: LucideIcon;
  skills: readonly string[];
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Punto de la línea de tiempo: estado apagado / encendido (clases aplicadas desde ScrollTrigger). */
const setDotLit = (dot: HTMLElement, lit: boolean) => {
  dot.classList.toggle('bg-accent-light', lit);
  dot.classList.toggle('shadow-[0_0_18px_rgba(165,180,252,0.9)]', lit);
  dot.classList.toggle('bg-ink', !lit);
};

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SubHeading: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex items-center gap-4">
    <p className="eyebrow shrink-0">{label}</p>
    <span className="hairline flex-1" />
  </div>
);

const About: React.FC = () => {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const bioRef = useRef<HTMLParagraphElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  useReveal(sectionRef);

  // Bio palabra a palabra (scrub) y línea de tiempo con progreso y puntos iluminados.
  useEffect(() => {
    const bio = bioRef.current;
    const timeline = timelineRef.current;
    const progress = progressRef.current;
    if (!bio || !timeline || !progress) return;

    gsap.registerPlugin(ScrollTrigger);
    const words = bio.querySelectorAll<HTMLElement>('[data-bio-word]');
    const rows = gsap.utils.toArray<HTMLElement>('[data-timeline-row]', timeline);
    const dots = rows.map((row) => row.querySelector<HTMLElement>('[data-timeline-dot]'));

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
          scrollTrigger: {
            trigger: bio,
            start: 'top 80%',
            end: 'bottom 60%',
            scrub: true,
          },
        }
      );

      gsap.fromTo(
        progress,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          transformOrigin: 'top center',
          scrollTrigger: {
            trigger: timeline,
            start: 'top center',
            end: 'bottom center',
            scrub: true,
          },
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

  const skillGroups: SkillGroup[] = [
    {
      title: t.about.skillCategories.webFrontend,
      icon: Code,
      skills: ['React.js', 'Next.js', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'HTML', 'CSS'],
    },
    {
      title: t.about.skillCategories.appDevelopment,
      icon: Smartphone,
      skills: ['React Native', 'Expo', 'Solito', 'Tamagui', 'Electron'],
    },
    {
      title: t.about.skillCategories.backend,
      icon: Server,
      skills: ['Node.js', 'Express.js', 'WebSockets', 'FastAPI', 'Django REST framework', 'Python', 'PHP'],
    },
    {
      title: t.about.skillCategories.databases,
      icon: Database,
      skills: ['MySQL', 'PostgreSQL', 'MongoDB', 'Supabase', 'DBeaver Community'],
    },
    {
      title: t.about.skillCategories.devopsPlatforms,
      icon: Wrench,
      skills: ['Git', 'Docker', 'Amazon Web Services (AWS)', 'Linux', 'SSH', 'Postman', 'n8n', 'WordPress'],
    },
    {
      title: t.about.skillCategories.softSkills,
      icon: BrainCircuit,
      skills: t.about.softSkillsList,
    },
  ];

  const experience = t.about.experienceDetails;
  const bioWords = t.about.description.split(' ');

  return (
    <section ref={sectionRef} id="about" data-cam="sun" className="relative py-24 md:py-36">
      <div className="section-shell">
        {/* Parte superior (encabezado + bio + datos): en escritorio ocupa ~58 % izquierdo; el Sol queda a la derecha */}
        <div className="lg:max-w-[58%]">
          <SectionHeading
            index="02"
            label={t.nav.about}
            title={t.ui.aboutHeading}
            station={{ code: '03', name: t.ui.stationSun, color: '#fbbf24' }}
          />

          <div data-reveal className="mt-14 grid gap-10 md:grid-cols-12">
            <p
              ref={bioRef}
              className="text-xl font-light leading-relaxed text-white/80 md:col-span-7 md:text-2xl"
              style={{ textShadow: '0 1px 12px rgba(7,6,15,0.85)' }}
            >
              {bioWords.map((word, index) => (
                <React.Fragment key={`${word}-${index}`}>
                  <span data-bio-word>{word}</span>
                  {' '}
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

        <div className="mt-24 md:mt-32">
          <SubHeading label={t.ui.stackTitle} />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {skillGroups.map((group, index) => {
              const Icon = group.icon;
              return (
                <article
                  key={group.title}
                  data-reveal
                  data-reveal-delay={index * 0.06}
                  onMouseMove={spotlightMove}
                  className="group spotlight glass glass-hover rounded-2xl p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
                        <Icon size={18} className="text-accent-light" />
                      </span>
                      <h3 className="font-medium text-white">{group.title}</h3>
                    </div>
                    <span className="font-mono text-xs text-text-secondary">{pad(group.skills.length)}</span>
                  </div>
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {group.skills.map((skill) => (
                      <li key={skill} className="chip">
                        {skill}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </div>

        <div className="mt-24 md:mt-32">
          <SubHeading label={t.ui.journeyTitle} />
          <div ref={timelineRef} className="relative mt-8">
            <div aria-hidden="true" className="fade-line-y pointer-events-none absolute bottom-0 left-0 top-0" />
            <div
              ref={progressRef}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 top-0 w-px bg-gradient-to-b from-accent-light to-fuchsia-300"
            />

            {experience.map((job, index) => (
              <React.Fragment key={job.role}>
                <div data-reveal-line className="fade-line" />
                <div
                  data-reveal
                  data-timeline-row
                  className="group relative grid gap-6 py-10 pl-8 md:grid-cols-12 md:pl-12"
                >
                  <span
                    data-timeline-dot
                    aria-hidden="true"
                    className="absolute left-0 top-[2.8rem] h-3 w-3 -translate-x-1/2 rounded-full border border-accent-light/50 bg-ink transition-all duration-500"
                  />

                  <div className="md:col-span-3">
                    <p className="font-mono text-accent-light">{pad(index + 1)}</p>
                    <p className="mt-2 font-mono text-xs text-text-secondary">{job.date}</p>
                  </div>

                  <div className="md:col-span-9">
                    <h3 className="text-2xl font-semibold text-white transition-colors duration-300 group-hover:text-accent-light">
                      {job.role}
                    </h3>
                    <p className="accent-serif mt-1 text-xl">{job.company}</p>
                    <ul className="mt-5 space-y-3 leading-relaxed text-text-secondary">
                      {job.responsibilities.map((responsibility) => (
                        <li key={responsibility} className="flex gap-3">
                          <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-star" />
                          <span>{responsibility}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                {index === experience.length - 1 && <div data-reveal-line className="fade-line" />}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
