export type Answer = 'ok' | 'nok' | 'na';
export type Severity = 'baja' | 'media' | 'alta' | 'critica';

export const SEVERITIES: { id: Severity; label: string }[] = [
  { id: 'baja', label: 'Baja' },
  { id: 'media', label: 'Media' },
  { id: 'alta', label: 'Alta' },
  { id: 'critica', label: 'Crítica' },
];

export interface Finding {
  id: string;
  /** Ítem del checklist al que corresponde (vacío si es un hallazgo general). */
  itemId?: string;
  description: string;
  severity: Severity;
  /** id de la foto guardada en IndexedDB. */
  photoId?: string;
  closed: boolean;
}

export interface Inspection {
  id: string;
  templateId: string;
  site: string;
  inspector: string;
  /** ISO 8601. */
  date: string;
  answers: Record<string, Answer>;
  findings: Finding[];
  status: 'borrador' | 'completada';
  /** true si ya se exportó (para saber qué falta por sacar del dispositivo). */
  exported: boolean;
  /** true si es dato de ejemplo (se puede borrar sin tocar datos reales). */
  demo?: boolean;
  updatedAt: number;
}

export interface TemplateItem {
  id: string;
  text: string;
}
export interface Template {
  id: string;
  name: string;
  area: string;
  items: TemplateItem[];
}

/** Formato de intercambio con el pipeline de automatización. */
export interface ExportFile {
  schema: 'hsec-inspect/v1';
  exportedAt: string;
  inspections: Inspection[];
}
