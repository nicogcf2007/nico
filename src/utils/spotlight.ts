import type React from 'react';

/**
 * Handler onMouseMove para elementos con la clase `.spotlight`:
 * actualiza --x / --y para que el borde y el brillo sigan al cursor.
 */
export const spotlightMove = (e: React.MouseEvent<HTMLElement>) => {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty('--x', `${e.clientX - rect.left}px`);
  el.style.setProperty('--y', `${e.clientY - rect.top}px`);
};
