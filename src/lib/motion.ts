import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import type { RefObject } from 'react';

/*
  Sistema de movimiento de InspectaHSEC (GSAP).

  Principio: el movimiento informa, no decora. Es una herramienta de terreno: cada animación
  confirma una acción (respondí, guardé, completé) o muestra de dónde viene algo (la hoja sube,
  el indicador de pestaña se desliza). Corto, sin rebotes, y nunca bloquea un toque.

  - Duraciones: 0,18 s (respuesta a un toque), 0,28 s (entrada), 0,6 s (datos del panel).
  - Curvas: power3.out para entrar, power2.in para salir. Sin elastic ni back.
  - Solo transform y opacity (autoAlpha): no recalcula el layout.
  - Con prefers-reduced-motion todo queda en su estado final, sin animar.
*/

gsap.registerPlugin(useGSAP);

export const DUR = { tap: 0.18, enter: 0.28, data: 0.6 } as const;
export const EASE = { out: 'power3.out', in: 'power2.in', inOut: 'power2.inOut' } as const;

gsap.defaults({ duration: DUR.enter, ease: EASE.out });

/** Condiciones para gsap.matchMedia(): se reevalúan solas si la persona cambia la preferencia. */
export const MOTION = {
  motion: '(prefers-reduced-motion: no-preference)',
  reduce: '(prefers-reduced-motion: reduce)',
} as const;

export const prefersReduced = () => matchMedia(MOTION.reduce).matches;

/**
 * Entrada escalonada de los elementos marcados con [data-reveal] dentro de `scope`.
 * `deps` vuelve a correr la entrada (por ejemplo al cambiar un filtro).
 */
export function useReveal(scope: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION.motion, () => {
        const items = gsap.utils.toArray<HTMLElement>('[data-reveal]');
        if (!items.length) return;
        // Escalonado con tope: una lista larga no tarda más de 0,3 s en aparecer completa.
        gsap.from(items, { y: 8, autoAlpha: 0, stagger: { amount: Math.min(0.3, items.length * 0.035) }, clearProps: 'transform,opacity,visibility' });
      });
    },
    { scope, dependencies: deps, revertOnUpdate: true },
  );
}

export { gsap, useGSAP };
