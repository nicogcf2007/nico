import React from 'react';

interface SectionHeadingProps {
  index: string;
  label: string;
  title: readonly [string, string];
  intro?: string;
  className?: string;
}

/** Envuelve cada palabra en una máscara para revelarla desde abajo (ver useReveal). */
export const MaskedWords: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => (
  <>
    {text.split(' ').map((word, i) => (
      <React.Fragment key={`${word}-${i}`}>
        <span className="word-mask">
          <span className={className}>{word}</span>
        </span>{' '}
      </React.Fragment>
    ))}
  </>
);

/**
 * Encabezado estándar de sección:
 * (01) ── ETIQUETA
 * Titular sans con la segunda parte en serif itálico con brillo.
 */
const SectionHeading: React.FC<SectionHeadingProps> = ({ index, label, title, intro, className = '' }) => (
  <header data-depth className={`grid gap-6 md:grid-cols-12 md:items-end ${className}`}>
    <div className="md:col-span-7">
      <p data-reveal className="eyebrow flex items-center gap-3">
        <span className="text-accent-light">({index})</span>
        <span className="h-px w-10 bg-gradient-to-r from-accent-light/70 to-transparent" />
        {label}
      </p>
      <h2
        data-reveal-words
        className="mt-5 text-balance text-4xl font-semibold leading-[1.02] tracking-tight text-white sm:text-5xl md:text-6xl"
      >
        <MaskedWords text={title[0]} />
        <MaskedWords text={title[1]} className="font-serif font-normal italic text-shimmer pr-[0.06em]" />
      </h2>
    </div>
    {intro && (
      <p data-reveal data-reveal-delay="0.15" className="max-w-md text-base leading-relaxed text-text-secondary md:col-span-5 md:justify-self-end">
        {intro}
      </p>
    )}
  </header>
);

export default SectionHeading;
