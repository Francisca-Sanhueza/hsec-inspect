import type { Answer, Finding, Inspection, Severity } from './types';
import { TEMPLATES } from './templates';

/** Generador pseudoaleatorio con semilla: los datos de ejemplo son siempre los mismos. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SITES = ['Planta Norte', 'Bodega Central', 'Obra Sur'];
const INSPECTORS = ['Inspector A', 'Inspector B', 'Inspector C'];

/** Datos 100 % sintéticos para probar la app y alimentar el pipeline de automatización. */
export function buildDemo(now = new Date(), count = 28): Inspection[] {
  const rnd = mulberry32(2026);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const out: Inspection[] = [];

  for (let n = 0; n < count; n++) {
    const daysAgo = Math.floor((1 - n / count) * 41 + rnd() * 1.5);
    const date = new Date(now);
    date.setDate(date.getDate() - daysAgo);
    date.setHours(8 + Math.floor(rnd() * 9), Math.floor(rnd() * 60), 0, 0);

    const tpl = pick(TEMPLATES);
    const okRate = 0.68 + 0.24 * (n / count); // la mejora se nota en el panel
    const answers: Record<string, Answer> = {};
    const findings: Finding[] = [];

    for (const item of tpl.items) {
      const r = rnd();
      const a: Answer = r < 0.06 ? 'na' : r < 0.06 + (1 - 0.06) * okRate ? 'ok' : 'nok';
      answers[item.id] = a;
      if (a === 'nok') {
        const s = rnd();
        const severity: Severity = s < 0.5 ? 'baja' : s < 0.8 ? 'media' : s < 0.95 ? 'alta' : 'critica';
        findings.push({
          id: `demo-${n}-${item.id}`,
          itemId: item.id,
          description: `No se cumple: ${item.text.toLowerCase()}.`,
          severity,
          closed: daysAgo > 12 && rnd() < 0.7,
        });
      }
    }

    out.push({
      id: `demo-${String(n + 1).padStart(3, '0')}`,
      templateId: tpl.id,
      site: pick(SITES),
      inspector: pick(INSPECTORS),
      date: date.toISOString(),
      answers,
      findings,
      status: 'completada',
      exported: false,
      demo: true,
      updatedAt: date.getTime(),
    });
  }
  return out;
}
