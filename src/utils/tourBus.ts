/**
 * Bus global del recorrido planetario de Projects, para que el resto de la app reaccione
 * (fondo estelar, navegación) sin acoplarse a la sección.
 *
 * Projects emite `nr:tour` en window cada vez que cambia algo relevante:
 *   active : índice del planeta enfocado (-1 = vista general o fuera del recorrido)
 *   accent : color hex del planeta activo (null si active = -1)
 *   travel : 0..1, cuánto se está viajando entre paradas (0 = detenido en una parada, 1 = a mitad de camino)
 *   inTour : el escenario del recorrido ocupa la pantalla
 * El último estado queda en `getTourState()` para quien se monte tarde.
 */
export interface TourBusDetail {
  active: number;
  accent: string | null;
  travel: number;
  inTour: boolean;
}

export const TOUR_EVENT = 'nr:tour';

let last: TourBusDetail = { active: -1, accent: null, travel: 0, inTour: false };

export const getTourState = (): TourBusDetail => last;

export const emitTour = (detail: TourBusDetail) => {
  const changed =
    detail.active !== last.active ||
    detail.inTour !== last.inTour ||
    detail.accent !== last.accent ||
    Math.abs(detail.travel - last.travel) > 0.02;
  if (!changed) return;
  last = detail;
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<TourBusDetail>(TOUR_EVENT, { detail }));
};

export const onTour = (cb: (d: TourBusDetail) => void): (() => void) => {
  const h = (e: Event) => cb((e as CustomEvent<TourBusDetail>).detail);
  window.addEventListener(TOUR_EVENT, h);
  return () => window.removeEventListener(TOUR_EVENT, h);
};
