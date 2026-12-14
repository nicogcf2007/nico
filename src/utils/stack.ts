/**
 * Lo que hago: la sección Sobre mí (lista) y la escena 3D (cada capacidad es un cúmulo de
 * asteroides con nombre en el cinturón) comparten el orden y el color de cada grupo.
 * Los nombres están en translations (ui.capabilities), en el mismo orden.
 */
export const CAPABILITY_COLORS: readonly string[] = ['#7dd3fc', '#5eead4', '#f0abfc', '#fbbf24', '#a3e635'];

/** Resaltar una capacidad (índice) en la escena. null = ninguna. */
export const CAPABILITY_EVENT = 'nr:capability';
/** Pulso de señal desde el sistema (contacto). */
export const SIGNAL_EVENT = 'nr:signal';

export const emitCapability = (index: number | null) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<number | null>(CAPABILITY_EVENT, { detail: index }));
};

export const emitSignal = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SIGNAL_EVENT));
};

/** Nombre corto para etiquetas: sigla entre paréntesis, sigla final en mayúsculas o el texto. */
export const shortName = (text: string): string => {
  const paren = /\(([^)]+)\)/.exec(text);
  if (paren) return paren[1];
  const last = text.trim().split(/\s+/).pop() ?? text;
  return last.length >= 2 && last.length <= 6 && last === last.toUpperCase() && /[A-Z]/.test(last) ? last : text;
};

/** Primer año (4 cifras) de un rango de fechas. */
export const firstYear = (date: string): string => /\d{4}/.exec(date)?.[0] ?? date;
