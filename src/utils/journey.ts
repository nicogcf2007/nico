/**
 * Viaje por el sistema solar: utilidades compartidas entre la escena (Cosmos) y las secciones.
 *
 * Cada elemento con `data-cam="<pose>"` es una parada de cámara. Cosmos mide el centro de cada
 * parada y, con el centro de la ventana, calcula un valor continuo:
 *   k + f  →  entre la parada k y la k + 1 (f = 0..1).
 */

type LenisWindow = Window & {
  lenis?: { scrollTo: (target: Element | number, options?: { offset?: number; duration?: number }) => void };
};

/** Centra el elemento en la pantalla (si es más alto que la ventana, alinea su inicio). */
export const scrollToCentered = (el: HTMLElement, duration = 1.6) => {
  const lenis = (window as LenisWindow).lenis;
  const offset = el.offsetHeight < window.innerHeight ? (el.offsetHeight - window.innerHeight) / 2 : 0;
  if (lenis) lenis.scrollTo(el, { offset, duration });
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: 'smooth' });
};

export interface CamStop {
  pose: string;
  /** centro del elemento en coordenadas de documento */
  centre: number;
  /** con `data-cam-hold`: la cámara no despega hacia la siguiente parada antes de esta posición */
  hold?: number;
}

/** Mide todas las paradas en orden de documento. */
export const measureStops = (): CamStop[] => {
  // El centro de la ventana nunca pasa de aquí: la última parada (pie corto) debe poder alcanzarse
  const maxCentre = document.documentElement.scrollHeight - window.innerHeight / 2;
  return Array.from(document.querySelectorAll<HTMLElement>('[data-cam]')).map((el) => {
    const r = el.getBoundingClientRect();
    // Paradas muy altas: el "centro" útil queda cerca de su inicio (la cámara llega
    // mientras se lee el principio de la sección)
    const reach = Math.min(r.height / 2, window.innerHeight * 0.5);
    const stop: CamStop = { pose: el.dataset.cam || 'overview', centre: Math.min(r.top + window.scrollY + reach, maxCentre) };
    // Bloques largos que se leen con la cámara quieta: el vuelo empieza al acabar de leerlos
    if (el.dataset.camHold !== undefined) stop.hold = r.bottom + window.scrollY - window.innerHeight * 0.4;
    return stop;
  });
};

export interface JourneyState {
  /** parada + fracción del vuelo hacia la siguiente (0..1, solo dentro de la ventana de vuelo) */
  value: number;
  /** parada + fracción lineal de scroll (para la deriva lenta mientras se lee) */
  raw: number;
}

/**
 * Valor del viaje para el centro de la ventana actual.
 * El vuelo entre dos paradas no ocupa todo el hueco: dura como mucho una pantalla y termina
 * un poco antes de la parada siguiente. En secciones largas la cámara se queda en su parada
 * mientras se lee y solo despega al final.
 */
export const journeyState = (stops: CamStop[], scrollY: number, viewportH: number): JourneyState => {
  const last = stops.length - 1;
  if (last < 1) return { value: 0, raw: 0 };
  const vc = scrollY + viewportH / 2;
  if (vc <= stops[0].centre) return { value: 0, raw: 0 };
  if (vc >= stops[last].centre) return { value: last, raw: last };
  let j = 0;
  while (j < last - 1 && vc >= stops[j + 1].centre) j++;
  const c0 = stops[j].centre;
  const c1 = stops[j + 1].centre;
  const gap = Math.max(1, c1 - c0);
  const span = Math.min(gap * 0.65, viewportH);
  const end = Math.max(c0 + span, c1 - viewportH * 0.15);
  const hold = stops[j].hold;
  // Con retención: el vuelo empieza más tarde (y dura menos, pero nunca menos de 0.35 pantallas)
  const start = hold !== undefined ? Math.min(Math.max(end - span, hold), end - viewportH * 0.35) : end - span;
  const f = Math.min(1, Math.max(0, (vc - start) / Math.max(1, end - start)));
  return { value: j + f, raw: j + (vc - c0) / gap };
};
