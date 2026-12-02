import { describe, expect, it } from 'vitest';
import { compliance, summarize, weekly } from './kpi';
import { NOW, daysAgo, finding, insp } from './testing';

describe('compliance', () => {
  it('es null cuando no hay respuestas', () => {
    expect(compliance([])).toBeNull();
    expect(compliance([insp()])).toBeNull();
  });

  it('calcula cumple / (cumple + no cumple)', () => {
    expect(compliance([insp({ answers: { a: 'ok', b: 'ok', c: 'ok', d: 'nok' } })])).toBe(75);
  });

  it('no cuenta los N/A', () => {
    expect(compliance([insp({ answers: { a: 'ok', b: 'nok', c: 'na', d: 'na' } })])).toBe(50);
    expect(compliance([insp({ answers: { a: 'na', b: 'na' } })])).toBeNull();
  });

  it('suma las respuestas de varias inspecciones antes de dividir', () => {
    const list = [insp({ answers: { a: 'ok' } }), insp({ answers: { a: 'ok', b: 'ok', c: 'nok' } })];
    expect(compliance(list)).toBe(75); // 3 de 4, no el promedio de 100 % y 66,7 %
  });
});

describe('weekly', () => {
  it('devuelve 6 semanas, la última es la actual (lunes 30/11)', () => {
    const w = weekly([], 6, NOW);
    expect(w).toHaveLength(6);
    expect(w.map((x) => x.label)).toEqual(['26/10', '2/11', '9/11', '16/11', '23/11', '30/11']);
  });

  it('agrupa por semana de lunes a domingo', () => {
    const list = [
      insp({ date: new Date(2026, 10, 30, 8).toISOString(), answers: { a: 'ok' } }), // lunes actual
      insp({ date: new Date(2026, 10, 29, 23, 59).toISOString(), answers: { a: 'nok' } }), // domingo anterior
    ];
    const w = weekly(list, 6, NOW);
    expect(w[5]).toMatchObject({ count: 1, compliance: 100 });
    expect(w[4]).toMatchObject({ count: 1, compliance: 0 });
  });

  it('deja compliance en null en semanas sin inspecciones', () => {
    const w = weekly([insp({ answers: { a: 'ok' } })], 6, NOW);
    expect(w.slice(0, 5).every((x) => x.count === 0 && x.compliance === null)).toBe(true);
  });
});

describe('summarize', () => {
  it('separa completadas de borradores', () => {
    const s = summarize([insp(), insp(), insp({ status: 'borrador' })], NOW);
    expect(s.inspections).toBe(2);
    expect(s.drafts).toBe(1);
  });

  it('ignora los hallazgos de borradores', () => {
    const s = summarize([insp({ status: 'borrador', findings: [finding('critica')] })], NOW);
    expect(s.openFindings).toBe(0);
    expect(s.criticalOpen).toBe(0);
  });

  it('compara los últimos 7 días contra los 7 anteriores', () => {
    const list = [
      insp({ date: daysAgo(1), answers: { a: 'ok', b: 'ok', c: 'ok', d: 'nok' } }), // 75 %
      insp({ date: daysAgo(9), answers: { a: 'ok', b: 'nok' } }), // 50 %
      insp({ date: daysAgo(20), answers: { a: 'nok' } }), // fuera de ambas ventanas
    ];
    const s = summarize(list, NOW);
    expect(s.last7.inspections).toBe(1);
    expect(s.last7.compliance).toBe(75);
    expect(s.last7.delta).toBe(25);
  });

  it('delta es null si falta alguna de las dos semanas', () => {
    const s = summarize([insp({ date: daysAgo(1), answers: { a: 'ok' } })], NOW);
    expect(s.last7.delta).toBeNull();
  });

  it('cuenta hallazgos abiertos, críticos y por severidad', () => {
    const s = summarize(
      [
        insp({
          findings: [finding('critica'), finding('critica', { closed: true }), finding('alta'), finding('media'), finding('baja')],
        }),
      ],
      NOW,
    );
    expect(s.openFindings).toBe(4);
    expect(s.criticalOpen).toBe(1);
    expect(s.bySeverity.find((x) => x.severity === 'critica')).toEqual({ severity: 'critica', total: 2, open: 1 });
    expect(s.bySeverity.find((x) => x.severity === 'baja')).toEqual({ severity: 'baja', total: 1, open: 1 });
  });

  describe('lista de atención', () => {
    it('solo incluye críticas y altas abiertas', () => {
      const s = summarize([insp({ findings: [finding('media'), finding('baja'), finding('alta', { closed: true }), finding('alta')] })], NOW);
      expect(s.attention).toHaveLength(1);
      expect(s.attention[0].f.severity).toBe('alta');
    });

    it('ordena por severidad y, a igual severidad, por antigüedad', () => {
      const viejaAlta = finding('alta', { description: 'vieja alta' });
      const nuevaAlta = finding('alta', { description: 'nueva alta' });
      const critica = finding('critica', { description: 'critica' });
      const s = summarize(
        [
          insp({ date: daysAgo(1), findings: [nuevaAlta] }),
          insp({ date: daysAgo(5), findings: [viejaAlta] }),
          insp({ date: daysAgo(2), findings: [critica] }),
        ],
        NOW,
      );
      expect(s.attention.map((x) => x.f.description)).toEqual(['critica', 'vieja alta', 'nueva alta']);
    });

    it('se limita a 5 elementos', () => {
      const s = summarize([insp({ findings: Array.from({ length: 8 }, () => finding('critica')) })], NOW);
      expect(s.attention).toHaveLength(5);
    });
  });

  it('agrupa por plantilla y omite las que no tienen inspecciones', () => {
    const s = summarize(
      [insp({ templateId: 'epp', answers: { a: 'ok' } }), insp({ templateId: 'epp', answers: { a: 'nok' } }), insp({ templateId: 'altura', answers: { a: 'ok' } })],
      NOW,
    );
    expect(s.byTemplate.map((t) => [t.id, t.count, t.compliance])).toEqual([
      ['epp', 2, 50],
      ['altura', 1, 100],
    ]);
  });

  it('con datos vacíos no falla', () => {
    const s = summarize([], NOW);
    expect(s).toMatchObject({ inspections: 0, compliance: null, openFindings: 0, attention: [] });
    expect(s.weekly).toHaveLength(6);
  });
});
