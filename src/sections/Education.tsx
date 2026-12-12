import React, { useRef } from 'react';
import gsap from 'gsap';
import { GraduationCap } from 'lucide-react';
import SectionHeading from '../components/SectionHeading';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { spotlightMove } from '../utils/spotlight';

const MAX_TILT = 5;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Spotlight + inclinación 3D suave (máx. 5°) que sigue al cursor. */
const handleTiltMove = (event: React.MouseEvent<HTMLElement>) => {
  spotlightMove(event);
  if (prefersReducedMotion()) return;

  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  const px = (event.clientX - rect.left) / rect.width - 0.5;
  const py = (event.clientY - rect.top) / rect.height - 0.5;

  gsap.to(el, {
    rotationX: -py * 2 * MAX_TILT,
    rotationY: px * 2 * MAX_TILT,
    transformPerspective: 1000,
    duration: 0.5,
    ease: 'power2.out',
    overwrite: 'auto',
  });
};

const handleTiltLeave = (event: React.MouseEvent<HTMLElement>) => {
  if (prefersReducedMotion()) return;
  gsap.to(event.currentTarget, {
    rotationX: 0,
    rotationY: 0,
    duration: 0.8,
    ease: 'power3.out',
    overwrite: 'auto',
  });
};

const Education: React.FC = () => {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  useReveal(sectionRef);

  return (
    <section ref={sectionRef} id="education" data-cam="belt" className="relative py-24 md:py-32">
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
      `}</style>
      <div className="section-shell">
        <SectionHeading
          index="03"
          label={t.nav.education}
          title={t.ui.educationHeading}
          station={{ code: '04', name: t.ui.stationBelt, color: '#c4b5fd' }}
        />

        {/* Tarjetas limitadas al ~55 % izquierdo en escritorio; el cinturón de asteroides queda a la derecha */}
        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:max-w-[55%]">
          {t.education.items.map((item, index) => (
            <article
              key={item.degree}
              data-reveal
              data-reveal-delay={index * 0.08}
              onMouseMove={handleTiltMove}
              onMouseLeave={handleTiltLeave}
              className="spotlight glass glass-hover group relative overflow-hidden rounded-2xl p-6 md:p-8"
            >
              <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent/20 opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100" />

              <div className="relative">
                <div className="flex items-start justify-between gap-4">
                  <span className="chip">{item.date}</span>
                  <span className="inline-flex animate-[float_6s_ease-in-out_infinite]">
                    <GraduationCap className="text-accent-light" />
                  </span>
                </div>
                <h3 className="mt-8 text-balance text-2xl font-semibold text-white">{item.degree}</h3>
                <p className="accent-serif mt-2 text-lg">{item.institution}</p>
                <p className="mt-4 leading-relaxed text-text-secondary">{item.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Education;
