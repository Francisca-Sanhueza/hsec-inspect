import { describe, expect, it } from 'vitest';
import { findingsCsv, parseExport, toExportFile } from './exporter';
import { finding, insp } from './testing';

describe('toExportFile', () => {
  it('declara el contrato hsec-inspect/v1 y guarda las inspecciones', () => {
    const list = [insp()];
    const f = toExportFile(list);
    expect(f.schema).toBe('hsec-inspect/v1');
    expect(f.inspections).toBe(list);
    expect(Number.isNaN(Date.parse(f.exportedAt))).toBe(false);
  });
});

describe('parseExport', () => {
  it('lee de vuelta lo que exporta toExportFile (ida y vuelta)', () => {
    const list = [insp({ answers: { a: 'ok', b: 'nok' }, findings: [finding('alta')] })];
    const back = parseExport(JSON.stringify(toExportFile(list)));
    expect(back).toEqual(list);
  });

  it('rechaza un esquema distinto', () => {
    expect(() => parseExport(JSON.stringify({ schema: 'otro/v9', inspections: [] }))).toThrow(/hsec-inspect\/v1/);
  });

  it('rechaza si inspections no es una lista', () => {
    expect(() => parseExport(JSON.stringify({ schema: 'hsec-inspect/v1', inspections: {} }))).toThrow();
  });

  it('rechaza JSON inválido', () => {
    expect(() => parseExport('no es json')).toThrow();
  });
});

describe('findingsCsv', () => {
  it('escribe el encabezado aunque no haya hallazgos', () => {
    expect(findingsCsv([insp()])).toBe('inspeccion,fecha,plantilla,sitio,inspector,severidad,estado,descripcion');
  });

  it('genera una fila por hallazgo con estado abierto o cerrado', () => {
    const csv = findingsCsv([insp({ id: 'x1', findings: [finding('alta'), finding('baja', { closed: true })] })]).split('\n');
    expect(csv).toHaveLength(3);
    expect(csv[1]).toContain('"alta","abierto"');
    expect(csv[2]).toContain('"baja","cerrado"');
  });

  it('escapa comillas y conserva comas dentro de la descripción', () => {
    const csv = findingsCsv([insp({ findings: [finding('media', { description: 'Falta "señal", urgente' })] })]).split('\n');
    expect(csv[1].endsWith('"Falta ""señal"", urgente"')).toBe(true);
  });

  it('usa el nombre de la plantilla, o el id si no existe', () => {
    const a = findingsCsv([insp({ templateId: 'epp', findings: [finding('baja')] })]);
    const b = findingsCsv([insp({ templateId: 'inexistente', findings: [finding('baja')] })]);
    expect(a).toContain('"Uso de EPP"');
    expect(b).toContain('"inexistente"');
  });
});
