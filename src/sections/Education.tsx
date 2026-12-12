import React, { useRef } from 'react';
import SectionHeading from '../components/SectionHeading';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { ACADEMY } from '../utils/planets';
import { shortName } from '../utils/stack';

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Parada: el planeta Academia. Cada estudio es una de sus lunas; la retícula de la escena
 * rodea la luna y su línea guía llega al punto [data-anchor] de la ficha.
 * Fichas como anotaciones HUD (sin caja) a la izquierda; el planeta queda a la derecha.
 */
const Education: React.FC = () => {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  useReveal(sectionRef);
  const accent = ACADEMY.accent;

  return (
    <section ref={sectionRef} id="education" data-cam="academy" data-cam-hold className="relative py-24 md:py-36">
      <div className="section-shell">
        <div className="lg:max-w-[52%]">
          <SectionHeading index="03" label={t.nav.education} title={t.ui.educationHeading} />
          <p data-reveal className="mt-6 flex items-center gap-3 text-sm text-text-secondary">
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }} />
            {t.ui.academyHint}
          </p>

          <div className="mt-[34vh] space-y-[44vh] lg:mt-16 lg:space-y-24">
            {t.education.items.map((item, index) => (
              <article key={item.degree} data-track className="relative isolate">
                <div aria-hidden="true" className="scrim" />
                {/* Ancla de la guía (a la derecha en escritorio, mirando al planeta) */}
                <p data-reveal className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-text-secondary lg:flex-row-reverse">
                  <span
                    data-anchor
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: accent, boxShadow: `0 0 0 4px ${accent}22, 0 0 14px ${accent}` }}
                  />
                  <span aria-hidden="true" className="h-px w-10 shrink-0 bg-gradient-to-r from-cyan-200 to-transparent lg:w-auto lg:flex-1 lg:bg-gradient-to-l" />
                  <span className="whitespace-nowrap">
                    <span style={{ color: accent }}>
                      {t.ui.moon} {pad(index + 1)}
                    </span>
                    <span className="mx-2.5 text-white/25">·</span>
                    {shortName(item.institution)}
                  </span>
                </p>

                <h3
                  data-reveal
                  data-reveal-delay="0.06"
                  className="mt-5 text-balance text-3xl font-semibold leading-[1.05] tracking-tight text-white sm:text-4xl"
                >
                  {item.degree}
                </h3>
                <p data-reveal data-reveal-delay="0.12" className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="accent-serif text-lg" style={{ color: accent }}>
                    {item.institution}
                  </span>
                  <span className="font-mono text-xs tracking-[0.12em] text-text-secondary">{item.date}</span>
                </p>
                <p data-reveal data-reveal-delay="0.18" className="mt-5 max-w-xl leading-relaxed text-text-secondary">
                  {item.detail}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Education;
