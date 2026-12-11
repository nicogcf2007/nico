import React from 'react';
// 'react-icons/fa' está tipado en src/types/react-icons.d.ts con solo 5 exports; estos iconos viven en fa6.
import { FaAws, FaDocker, FaNodeJs, FaPython, FaReact } from 'react-icons/fa6';
import { SiAstro, SiFastapi, SiGreensock, SiMysql, SiNextdotjs, SiPostgresql, SiTailwindcss, SiThreedotjs, SiTypescript } from 'react-icons/si';
import { useLanguage } from '../hooks/useLanguage';

type IconComponent = React.FC<{ size?: number; 'aria-hidden'?: 'true' }>;

// react-icons 5.x tipa IconType con retorno ReactNode, que TS rechaza en JSX con @types/react 18.
// El cast es el mismo criterio que usa contacts.tsx con FaWhatsapp.
const asIcon = (Icon: unknown) => Icon as IconComponent;

interface Technology {
  name: string;
  Icon: IconComponent;
}

const ICON_SIZE = 20;

const technologies: Technology[] = [
  { name: 'React', Icon: asIcon(FaReact) },
  { name: 'React Native', Icon: asIcon(FaReact) },
  { name: 'Next.js', Icon: asIcon(SiNextdotjs) },
  { name: 'Astro', Icon: asIcon(SiAstro) },
  { name: 'TypeScript', Icon: asIcon(SiTypescript) },
  { name: 'Three.js', Icon: asIcon(SiThreedotjs) },
  { name: 'Node.js', Icon: asIcon(FaNodeJs) },
  { name: 'Python', Icon: asIcon(FaPython) },
  { name: 'FastAPI', Icon: asIcon(SiFastapi) },
  { name: 'Tailwind', Icon: asIcon(SiTailwindcss) },
  { name: 'GSAP', Icon: asIcon(SiGreensock) },
  { name: 'MySQL', Icon: asIcon(SiMysql) },
  { name: 'PostgreSQL', Icon: asIcon(SiPostgresql) },
  { name: 'Docker', Icon: asIcon(FaDocker) },
  { name: 'AWS', Icon: asIcon(FaAws) },
];

const TechMarquee: React.FC = () => {
  const { t } = useLanguage();

  const renderItems = (hidden: boolean) =>
    technologies.map(({ name, Icon }) => (
      <span
        key={`${name}-${hidden ? 'copy' : 'main'}`}
        aria-hidden={hidden || undefined}
        className="mx-6 inline-flex items-center gap-2.5 text-lg text-white/45 transition-colors duration-300 hover:text-white"
      >
        <Icon size={ICON_SIZE} aria-hidden="true" />
        {name}
      </span>
    ));

  return (
    <section aria-label={t.ui.stackBand} className="relative border-y border-white/[0.06] py-10">
      <p className="eyebrow mb-6 text-center">{t.ui.stackBand}</p>
      <div className="tech-marquee marquee-mask overflow-hidden">
        <div className="tech-marquee-track">
          {renderItems(false)}
          {renderItems(true)}
        </div>
      </div>
    </section>
  );
};

export default TechMarquee;
