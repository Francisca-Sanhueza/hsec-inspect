import type { Answer, Finding, Inspection, Severity } from './types';

/** Miércoles 2 de diciembre de 2026, 12:00 (hora local). La semana empieza el lunes 30 de noviembre. */
export const NOW = new Date(2026, 11, 2, 12, 0, 0);

/** Fecha local `d` días antes de NOW (a las 10:00), en ISO. */
export const daysAgo = (d: number) => {
  const x = new Date(NOW);
  x.setDate(x.getDate() - d);
  x.setHours(10, 0, 0, 0);
  return x.toISOString();
};

export function insp(over: Partial<Inspection> & { answers?: Record<string, Answer> } = {}): Inspection {
  return {
    id: 'i-' + Math.random().toString(36).slice(2, 8),
    templateId: 'epp',
    site: 'Planta Norte',
    inspector: 'Inspector A',
    date: daysAgo(0),
    answers: {},
    findings: [],
    status: 'completada',
    exported: false,
    updatedAt: 0,
    ...over,
  };
}

export const finding = (severity: Severity, over: Partial<Finding> = {}): Finding => ({
  id: 'f-' + Math.random().toString(36).slice(2, 8),
  description: 'Hallazgo de prueba',
  severity,
  closed: false,
  ...over,
});
