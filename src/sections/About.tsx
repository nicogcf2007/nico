import React, { useRef } from 'react';
import { BrainCircuit, Code, Database, Server, Smartphone, Wrench } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import SectionHeading from '../components/SectionHeading';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';

interface SkillGroup {
  title: string;
  icon: LucideIcon;
  skills: readonly string[];
}

const pad = (value: number) => String(value).padStart(2, '0');

const SubHeading: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex items-center gap-4">
    <p className="eyebrow shrink-0">{label}</p>
    <span className="hairline flex-1" />
  </div>
);

const About: React.FC = () => {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  useReveal(sectionRef);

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

  return (
    <section ref={sectionRef} id="about" className="relative py-24 md:py-36">
      <div className="section-shell">
        <SectionHeading index="02" label={t.nav.about} title={t.ui.aboutHeading} />

        <div data-reveal className="mt-14 grid gap-10 md:grid-cols-12">
          <p className="text-xl font-light leading-relaxed text-white/80 md:col-span-7 md:text-2xl">
            {t.about.description}
          </p>
          <dl className="md:col-span-5">
            {t.ui.aboutFacts.map((fact) => (
              <div key={fact.label} className="border-b border-white/[0.08] py-4">
                <dt className="eyebrow">{fact.label}</dt>
                <dd className="mt-1.5 text-white">{fact.value}</dd>
              </div>
            ))}
          </dl>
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
                  className="glass glass-hover rounded-2xl p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]">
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
          <div className="mt-8">
            {experience.map((job, index) => (
              <div
                key={job.role}
                data-reveal
                className={`group grid gap-6 border-t border-white/[0.08] py-10 md:grid-cols-12 ${
                  index === experience.length - 1 ? 'border-b' : ''
                }`}
              >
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
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
