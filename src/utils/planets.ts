/**
 * Configuración compartida del sistema solar de proyectos.
 * Un planeta por proyecto (mismo orden que getProjects), con 1-3 lunas decorativas.
 * Las órbitas dejan aire entre planetas (anillos y lunas incluidos) para que nunca se crucen.
 *
 * Tipos de superficie (uType en el shader):
 *   0 = gigante gaseoso con bandas y tormenta
 *   1 = mundo helado/rocoso con cráteres y casquetes
 *   2 = mundo oceánico con continentes, nubes y luces nocturnas
 *   3 = mundo volcánico/cristalino con grietas incandescentes
 */
export interface PlanetConfig {
  type: 0 | 1 | 2 | 3;
  /** color claro de superficie */
  a: string;
  /** color oscuro de superficie */
  b: string;
  /** color de atmósfera / detalles */
  c: string;
  /** acento de UI (chips, números, bordes) asociado al planeta */
  accent: string;
  radius: number;
  orbit: number;
  /** velocidad angular de la órbita (rad/s) */
  speed: number;
  /** inclinación del eje (rad) */
  tilt: number;
  ring: boolean;
  tag: { es: string; en: string };
}

export const PLANETS: PlanetConfig[] = [
  { type: 0, a: '#7fe7d6', b: '#0f5466', c: '#d9fbf4', accent: '#5eead4', radius: 1.2, orbit: 7.0, speed: 0.11, tilt: 0.42, ring: true, tag: { es: 'Fintech', en: 'Fintech' } },
  { type: 1, a: '#d4c8ff', b: '#4a2d8f', c: '#efeaff', accent: '#c4b5fd', radius: 0.85, orbit: 10.6, speed: 0.08, tilt: 0.25, ring: false, tag: { es: 'IA', en: 'AI' } },
  { type: 3, a: '#ff8fc8', b: '#3a0c2a', c: '#ffd1ea', accent: '#f9a8d4', radius: 0.78, orbit: 17.2, speed: 0.06, tilt: 0.12, ring: false, tag: { es: 'Frontend', en: 'Frontend' } },
  { type: 2, a: '#5fae6e', b: '#123a7a', c: '#bfe0ff', accent: '#7dd3fc', radius: 1.0, orbit: 21.6, speed: 0.045, tilt: 0.41, ring: false, tag: { es: 'Tiempo real', en: 'Real-time' } },
];

/**
 * Planeta propio ("Nicolás"), el más exterior: de él sale todo lo demás.
 * Sus satélites artificiales son los empleos (experiencia) y sus lunas, los estudios.
 * Queda fuera del encuadre de la vista general de proyectos.
 */
export const HOME_PLANET: PlanetConfig = {
  type: 2, a: '#8f7cf6', b: '#0d1a4f', c: '#a5f3fc', accent: '#a5f3fc',
  radius: 1.3, orbit: 29, speed: 0.025, tilt: 0.36, ring: true, tag: { es: 'Nicolás', en: 'Nicolas' },
};

/** Color de los satélites (experiencia) */
export const TRAJECTORY_ACCENT = '#fdba74';

/** Cinturón de asteroides entre la órbita 2 y la 3 */
export const ASTEROID_BELT = { inner: 13.4, outer: 14.8 };

/**
 * Estado del recorrido, escrito por la sección Projects (scroll) y leído por la escena cada frame.
 * stop: valor continuo. 0 = vista general, i + 1 = enfocado en el planeta i,
 * PLANETS.length + 1 (o projects.length + 1) = vista general final.
 */
export interface TourState {
  stop: number;
}

/** Lado de la pantalla donde se ve el planeta enfocado (la tarjeta va en el lado opuesto). */
export const planetSide = (index: number): 'left' | 'right' => (index % 2 === 0 ? 'left' : 'right');
