import { describe, expect, it } from 'vitest';
import { TEMPLATES, templateById } from './templates';
import { buildDemo } from './seed';
import { compliance } from './kpi';
import { NOW } from './testing';

describe('plantillas', () => {
  it('tienen ids únicos y al menos un ítem', () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const t of TEMPLATES) expect(t.items.length).toBeGreaterThan(0);
  });

  it('no repiten ids de ítem dentro de una plantilla', () => {
    for (const t of TEMPLATES) expect(new Set(t.items.map((i) => i.id)).size).toBe(t.items.length);
  });

  it('templateById devuelve undefined si no existe', () => {
    expect(templateById('epp')?.name).toBe('Uso de EPP');
    expect(templateById('nada')).toBeUndefined();
  });
});

describe('datos de ejemplo', () => {
  it('son deterministas: la misma semilla da las mismas inspecciones', () => {
    expect(buildDemo(NOW)).toEqual(buildDemo(NOW));
  });

  it('están marcados como demo y son todos completadas', () => {
    const d = buildDemo(NOW);
    expect(d).toHaveLength(28);
    expect(d.every((i) => i.demo === true && i.status === 'completada')).toBe(true);
  });

  it('cada hallazgo corresponde a un ítem "no cumple" de su plantilla', () => {
    for (const i of buildDemo(NOW)) {
      const tpl = templateById(i.templateId)!;
      const ids = new Set(tpl.items.map((x) => x.id));
      for (const f of i.findings) {
        expect(ids.has(f.itemId!)).toBe(true);
        expect(i.answers[f.itemId!]).toBe('nok');
      }
    }
  });

  it('el cumplimiento mejora con el tiempo (lo que muestra el panel)', () => {
    const d = buildDemo(NOW);
    const sorted = [...d].sort((a, b) => a.date.localeCompare(b.date));
    const half = Math.floor(sorted.length / 2);
    expect(compliance(sorted.slice(half))!).toBeGreaterThan(compliance(sorted.slice(0, half))!);
  });
});
