import type { ExportFile, Inspection } from './types';
import { templateById } from './templates';

export function toExportFile(inspections: Inspection[]): ExportFile {
  return { schema: 'hsec-inspect/v1', exportedAt: new Date().toISOString(), inspections };
}

const q = (v: string | number | boolean | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export function findingsCsv(inspections: Inspection[]): string {
  const head = ['inspeccion', 'fecha', 'plantilla', 'sitio', 'inspector', 'severidad', 'estado', 'descripcion'];
  const rows = inspections.flatMap((i) =>
    i.findings.map((f) =>
      [
        i.id,
        i.date,
        templateById(i.templateId)?.name ?? i.templateId,
        i.site,
        i.inspector,
        f.severity,
        f.closed ? 'cerrado' : 'abierto',
        f.description,
      ]
        .map(q)
        .join(','),
    ),
  );
  return [head.join(','), ...rows].join('\n');
}

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Lee un JSON exportado y valida lo mínimo antes de importarlo. */
export function parseExport(text: string): Inspection[] {
  const data = JSON.parse(text) as Partial<ExportFile>;
  if (data.schema !== 'hsec-inspect/v1' || !Array.isArray(data.inspections)) {
    throw new Error('El archivo no tiene el formato hsec-inspect/v1.');
  }
  return data.inspections;
}
