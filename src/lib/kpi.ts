import type { Inspection, Severity } from './types';
import { TEMPLATES } from './templates';

/** Cumplimiento = "cumple" / ("cumple" + "no cumple"). Los "N/A" no cuentan. */
export function compliance(list: Inspection[]): number | null {
  let ok = 0;
  let nok = 0;
  for (const i of list) for (const a of Object.values(i.answers)) a === 'ok' ? ok++ : a === 'nok' && nok++;
  return ok + nok === 0 ? null : (ok / (ok + nok)) * 100;
}

const monday = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};

export function weekly(list: Inspection[], weeks = 6, now = new Date()) {
  const start = monday(now);
  return Array.from({ length: weeks }, (_, k) => {
    const from = new Date(start);
    from.setDate(from.getDate() - 7 * (weeks - 1 - k));
    const to = new Date(from);
    to.setDate(to.getDate() + 7);
    const inWeek = list.filter((i) => {
      const t = new Date(i.date);
      return t >= from && t < to;
    });
    return {
      label: `${from.getDate()}/${from.getMonth() + 1}`,
      count: inWeek.length,
      compliance: compliance(inWeek),
    };
  });
}

const DAY = 24 * 3600 * 1000;
const SEV_RANK: Record<Severity, number> = { critica: 0, alta: 1, media: 2, baja: 3 };

export function summarize(all: Inspection[], now = new Date()) {
  const done = all.filter((i) => i.status === 'completada');
  const findings = done.flatMap((i) => i.findings);
  const open = findings.filter((f) => !f.closed);

  // Últimos 7 días contra los 7 anteriores.
  const inRange = (i: Inspection, fromDays: number, toDays: number) => {
    const age = (now.getTime() - new Date(i.date).getTime()) / DAY;
    return age >= fromDays && age < toDays;
  };
  const last7 = done.filter((i) => inRange(i, 0, 7));
  const prev7 = done.filter((i) => inRange(i, 7, 14));
  const c7 = compliance(last7);
  const p7 = compliance(prev7);

  // Lo que requiere atención: hallazgos graves aún abiertos, los más severos y antiguos primero.
  const attention = done
    .flatMap((i) => i.findings.filter((f) => !f.closed && (f.severity === 'critica' || f.severity === 'alta')).map((f) => ({ f, i })))
    .sort((a, b) => SEV_RANK[a.f.severity] - SEV_RANK[b.f.severity] || a.i.date.localeCompare(b.i.date))
    .slice(0, 5);
  const bySeverity = (['critica', 'alta', 'media', 'baja'] as Severity[]).map((s) => ({
    severity: s,
    total: findings.filter((f) => f.severity === s).length,
    open: open.filter((f) => f.severity === s).length,
  }));
  return {
    inspections: done.length,
    drafts: all.length - done.length,
    compliance: compliance(done),
    last7: { inspections: last7.length, compliance: c7, delta: c7 != null && p7 != null ? c7 - p7 : null },
    attention,
    openFindings: open.length,
    criticalOpen: open.filter((f) => f.severity === 'critica').length,
    bySeverity,
    byTemplate: TEMPLATES.map((t) => {
      const list = done.filter((i) => i.templateId === t.id);
      return { id: t.id, name: t.name, count: list.length, compliance: compliance(list) };
    }).filter((t) => t.count > 0),
    weekly: weekly(done),
  };
}
