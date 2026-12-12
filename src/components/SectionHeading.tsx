import React from 'react';
import { useLanguage } from '../hooks/useLanguage';

export interface StationInfo {
  code: string;
  name: string;
  color: string;
}

interface SectionHeadingProps {
  index: string;
  label: string;
  title: readonly [string, string];
  intro?: string;
  className?: string;
  station?: StationInfo;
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

/** Chip de "parada" del viaje: punto de color con glow + "Parada 03 · El Sol". */
export const StationChip: React.FC<{ station: StationInfo; className?: string }> = ({ station, className = '' }) => {
  const { t } = useLanguage();
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.22em] text-text-secondary ${className}`}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: station.color, boxShadow: `0 0 8px ${station.color}, 0 0 2px ${station.color}` }}
      />
      {t.ui.stationLabel} {station.code} · {station.name}
    </span>
  );
};

/**
 * Encabezado estándar de sección:
 * (01) ── ETIQUETA
 * Titular sans con la segunda parte en serif itálico con brillo.
 */
const SectionHeading: React.FC<SectionHeadingProps> = ({ index, label, title, intro, className = '', station }) => (
  <header className={`grid gap-6 md:grid-cols-12 md:items-end ${className}`}>
    <div className="md:col-span-7">
      {station && (
        <div data-reveal className="mb-4">
          <StationChip station={station} />
        </div>
      )}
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
