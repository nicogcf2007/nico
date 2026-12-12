import React, { useEffect, useRef } from 'react';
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
  /** Color de marca que toma el icono al pasar el ratón. */
  color: string;
}

const ICON_SIZE = 20;
const ICON_SIZE_SMALL = 16;

const technologies: Technology[] = [
  { name: 'React', Icon: asIcon(FaReact), color: '#61DAFB' },
  { name: 'React Native', Icon: asIcon(FaReact), color: '#61DAFB' },
  { name: 'Next.js', Icon: asIcon(SiNextdotjs), color: '#FFFFFF' },
  { name: 'Astro', Icon: asIcon(SiAstro), color: '#FF5D01' },
  { name: 'TypeScript', Icon: asIcon(SiTypescript), color: '#3178C6' },
  { name: 'Three.js', Icon: asIcon(SiThreedotjs), color: '#FFFFFF' },
  { name: 'Node.js', Icon: asIcon(FaNodeJs), color: '#5FA04E' },
  { name: 'Python', Icon: asIcon(FaPython), color: '#FFD43B' },
  { name: 'FastAPI', Icon: asIcon(SiFastapi), color: '#009688' },
  { name: 'Tailwind', Icon: asIcon(SiTailwindcss), color: '#38BDF8' },
  { name: 'GSAP', Icon: asIcon(SiGreensock), color: '#88CE02' },
  { name: 'MySQL', Icon: asIcon(SiMysql), color: '#4479A1' },
  { name: 'PostgreSQL', Icon: asIcon(SiPostgresql), color: '#4169E1' },
  { name: 'Docker', Icon: asIcon(FaDocker), color: '#2496ED' },
  { name: 'AWS', Icon: asIcon(FaAws), color: '#FF9900' },
];

// Segunda fila: mismas tecnologías en orden inverso para que no se repitan en espejo.
const secondRow = [...technologies].reverse();

const renderItems = (list: Technology[], hidden: boolean, size: number, itemClass: string) =>
  list.map(({ name, Icon, color }) => (
    <span
      key={name}
      aria-hidden={hidden || undefined}
      style={{ '--brand': color } as React.CSSProperties}
      className={`group/item mx-6 inline-flex items-center gap-2.5 text-white/45 transition-colors duration-300 hover:text-white ${itemClass}`}
    >
      <span className="inline-flex transition-colors duration-300 group-hover/item:text-[var(--brand)]">
        <Icon size={size} aria-hidden="true" />
      </span>
      {name}
    </span>
  ));

const TechMarquee: React.FC = () => {
  const { t } = useLanguage();
  const marqueeRef = useRef<HTMLDivElement>(null);

  // Pausa la animación CSS cuando la marquesina sale del viewport (ver .tech-marquee[data-offscreen]).
  useEffect(() => {
    const el = marqueeRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(([entry]) => {
      el.dataset.offscreen = entry.isIntersecting ? 'false' : 'true';
    });
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  return (
    <section aria-label={t.ui.stackBand} className="relative py-10">
      <p className="eyebrow mb-6 text-center">{t.ui.stackBand}</p>
      <div ref={marqueeRef} className="tech-marquee marquee-mask flex flex-col gap-4 overflow-hidden">
        <div className="tech-marquee-track">
          {renderItems(technologies, false, ICON_SIZE, 'text-lg')}
          {renderItems(technologies, true, ICON_SIZE, 'text-lg')}
        </div>
        <div
          aria-hidden="true"
          className="tech-marquee-track opacity-60"
          style={{ animationDirection: 'reverse', animationDuration: '50s' }}
        >
          {renderItems(secondRow, true, ICON_SIZE_SMALL, 'text-base')}
          {renderItems(secondRow, true, ICON_SIZE_SMALL, 'text-base')}
        </div>
      </div>
    </section>
  );
};

export default TechMarquee;
