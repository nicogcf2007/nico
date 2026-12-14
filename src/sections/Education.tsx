import React, { useRef } from 'react';
import SectionHeading from '../components/SectionHeading';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { HOME_PLANET } from '../utils/planets';

/**
 * Parada: el planeta propio, ahora desde el lado de sus lunas. Cada estudio es una luna;
 * la retícula de la escena rodea la luna y su línea guía llega al punto [data-anchor] de la ficha.
 */
const Education: React.FC = () => {
  const { t, language } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  useReveal(sectionRef, [language]);
  const accent = HOME_PLANET.accent;

  return (
    <section ref={sectionRef} id="education" data-cam="academy" data-cam-hold className="relative py-24 md:py-36">
      <div className="section-shell">
        <div className="lg:max-w-[50%]">
          <SectionHeading title={t.ui.educationHeading} />

          <div className="mt-[34vh] space-y-[44vh] lg:mt-20 lg:space-y-28">
            {t.education.items.map((item) => (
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
                  <span className="whitespace-nowrap normal-case tracking-[0.14em]">{item.date}</span>
                </p>

                <h3
                  data-reveal
                  data-reveal-delay="0.06"
                  className="mt-5 text-balance text-[2rem] font-semibold leading-[1.02] tracking-[-0.03em] text-white sm:text-5xl"
                >
                  {item.degree}
                </h3>
                <p data-reveal data-reveal-delay="0.12" className="accent-serif mt-3 text-xl md:text-2xl" style={{ color: accent }}>
                  {item.institution}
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
