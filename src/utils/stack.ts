/**
 * Stack técnico: lo usan la sección Sobre mí (lista) y la escena 3D (cada tecnología es un
 * asteroide con nombre en el cinturón). Un color por categoría para enlazar ambas vistas.
 */
export type StackGroupKey = 'webFrontend' | 'appDevelopment' | 'backend' | 'databases' | 'devopsPlatforms';

export interface StackGroup {
  key: StackGroupKey;
  color: string;
  skills: readonly string[];
}

export const STACK: readonly StackGroup[] = [
  { key: 'webFrontend', color: '#a5b4fc', skills: ['React.js', 'Next.js', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'HTML', 'CSS'] },
  { key: 'appDevelopment', color: '#5eead4', skills: ['React Native', 'Expo', 'Solito', 'Tamagui', 'Electron'] },
  { key: 'backend', color: '#fbbf24', skills: ['Node.js', 'Express.js', 'WebSockets', 'FastAPI', 'Django REST framework', 'Python', 'PHP'] },
  { key: 'databases', color: '#f9a8d4', skills: ['MySQL', 'PostgreSQL', 'MongoDB', 'Supabase', 'DBeaver Community'] },
  { key: 'devopsPlatforms', color: '#7dd3fc', skills: ['Git', 'Docker', 'Amazon Web Services (AWS)', 'Linux', 'SSH', 'Postman', 'n8n', 'WordPress'] },
];

export interface StackSkill {
  name: string;
  group: number;
  color: string;
}

export const STACK_SKILLS: readonly StackSkill[] = STACK.flatMap((g, group) =>
  g.skills.map((name) => ({ name, group, color: g.color }))
);

/** Resaltar una tecnología (o una categoría con `group:<i>`) en la escena. null = ninguna. */
export const TECH_EVENT = 'nr:tech';
/** Pulso de señal desde el sistema (contacto). */
export const SIGNAL_EVENT = 'nr:signal';

export const emitTech = (name: string | null) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<string | null>(TECH_EVENT, { detail: name }));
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
