import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { CustomEase } from 'gsap/CustomEase';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { Draggable } from 'gsap/Draggable';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import type { RefObject } from 'react';

/*
  Sistema de movimiento de InspectaHSEC (GSAP 3.15; todos los plugins son gratuitos).

  Principio: el movimiento informa, no decora. Es una herramienta de terreno: cada animación
  confirma una acción (respondí, guardé, completé) o muestra de dónde viene algo (la hoja sube,
  el indicador se desliza, la lista se reacomoda). Corto, sin rebotes, y nunca bloquea un toque.

  Plugins y para qué se usa cada uno:
  - CustomEase  → curva de marca "senal": sale rápido y se asienta suave.
  - SplitText   → títulos de pantalla que entran por caracteres, con máscara.
  - Flip        → la lista se reacomoda al filtrar (las filas viajan a su nuevo lugar).
  - DrawSVG     → el anillo de cumplimiento se dibuja; el ✓ del aviso se traza.
  - ScrollTrigger → los bloques del panel se llenan al aparecer en pantalla.
  - Draggable   → la hoja inferior se cierra arrastrándola hacia abajo.

  - Duraciones: 0,18 s (respuesta a un toque), 0,32 s (entrada), 0,7 s (datos del panel).
  - Solo transform, opacity y trazos SVG: no recalcula el layout.
  - Con prefers-reduced-motion todo queda en su estado final, sin animar.
*/

gsap.registerPlugin(useGSAP, CustomEase, DrawSVGPlugin, Draggable, Flip, ScrollTrigger, SplitText);

CustomEase.create('senal', '0.22, 1, 0.36, 1');

export const DUR = { tap: 0.18, enter: 0.32, data: 0.7 } as const;
export const EASE = { out: 'senal', in: 'power2.in', inOut: 'power2.inOut' } as const;

gsap.defaults({ duration: DUR.enter, ease: EASE.out });

/** Condiciones para gsap.matchMedia(): se reevalúan solas si la persona cambia la preferencia. */
export const MOTION = {
  motion: '(prefers-reduced-motion: no-preference)',
  reduce: '(prefers-reduced-motion: reduce)',
} as const;

export const prefersReduced = () => matchMedia(MOTION.reduce).matches;

/**
 * Entrada escalonada de los elementos marcados con [data-reveal] dentro de `scope`.
 * `deps` vuelve a correr la entrada.
 */
export function useReveal(scope: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION.motion, () => {
        const items = gsap.utils.toArray<HTMLElement>('[data-reveal]');
        if (!items.length) return;
        // Escalonado con tope: una lista larga no tarda más de 0,3 s en aparecer completa.
        gsap.from(items, { y: 10, autoAlpha: 0, stagger: { amount: Math.min(0.3, items.length * 0.035) }, clearProps: 'transform,opacity,visibility' });
      });
    },
    { scope, dependencies: deps, revertOnUpdate: true },
  );
}

/**
 * Título que entra por caracteres desde una máscara (SplitText).
 * aria "auto": el lector de pantalla lee el título completo, no letra por letra.
 * autoSplit vuelve a dividir cuando cargan las fuentes o cambia el ancho.
 */
export function useSplitTitle(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useGSAP(
    () => {
      if (!ref.current || prefersReduced()) return;
      const split = SplitText.create(ref.current, {
        type: 'chars',
        mask: 'chars',
        autoSplit: true,
        onSplit: (self) => gsap.from(self.chars, { yPercent: 110, duration: 0.5, stagger: 0.018 }),
      });
      return () => split.revert();
    },
    { dependencies: deps, revertOnUpdate: true },
  );
}

export { gsap, useGSAP, Draggable, Flip, ScrollTrigger };
