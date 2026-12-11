import React from 'react';

interface SectionHeadingProps {
  index: string;
  label: string;
  title: readonly [string, string];
  intro?: string;
  className?: string;
}

/**
 * Encabezado estándar de sección:
 * (01) — ETIQUETA
 * Titular sans con la segunda parte en serif itálico.
 */
const SectionHeading: React.FC<SectionHeadingProps> = ({ index, label, title, intro, className = '' }) => (
  <header className={`grid gap-6 md:grid-cols-12 md:items-end ${className}`}>
    <div className="md:col-span-7">
      <p data-reveal className="eyebrow flex items-center gap-3">
        <span className="text-accent-light">({index})</span>
        <span className="h-px w-8 bg-white/20" />
        {label}
      </p>
      <h2
        data-reveal
        className="mt-5 text-balance text-4xl font-semibold leading-[1.02] tracking-tight text-white sm:text-5xl md:text-6xl"
      >
        {title[0]} <span className="accent-serif">{title[1]}</span>
      </h2>
    </div>
    {intro && (
      <p data-reveal className="max-w-md text-base leading-relaxed text-text-secondary md:col-span-5 md:justify-self-end">
        {intro}
      </p>
    )}
  </header>
);

export default SectionHeading;
