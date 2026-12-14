import React from 'react';

interface SectionHeadingProps {
  title: readonly [string, string];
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

/** Encabezado de sección: titular sans con la segunda parte en serif itálico con brillo. */
const SectionHeading: React.FC<SectionHeadingProps> = ({ title, className = '' }) => (
  <header data-depth className={`relative ${className}`}>
    <h2
      data-reveal-words
      className="text-balance text-4xl font-semibold leading-[1.02] tracking-tight text-white sm:text-5xl md:text-6xl"
    >
      <MaskedWords text={title[0]} />
      <MaskedWords text={title[1]} className="font-serif font-normal italic text-shimmer pr-[0.06em]" />
    </h2>
  </header>
);

export default SectionHeading;
