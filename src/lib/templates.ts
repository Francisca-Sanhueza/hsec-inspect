import type { Template } from './types';

/** Plantillas genéricas de ejemplo (no corresponden a ninguna empresa ni normativa específica). */
export const TEMPLATES: Template[] = [
  {
    id: 'epp',
    name: 'Uso de EPP',
    area: 'Seguridad',
    items: [
      { id: 'casco', text: 'Casco de seguridad en buen estado y bien ajustado' },
      { id: 'calzado', text: 'Calzado de seguridad adecuado a la zona' },
      { id: 'lentes', text: 'Protección ocular en tareas que lo requieren' },
      { id: 'guantes', text: 'Guantes adecuados a la tarea' },
      { id: 'auditiva', text: 'Protección auditiva en zonas con ruido' },
      { id: 'reflectante', text: 'Ropa de alta visibilidad donde corresponde' },
    ],
  },
  {
    id: 'orden',
    name: 'Orden y aseo',
    area: 'Seguridad',
    items: [
      { id: 'pasillos', text: 'Pasillos y vías de circulación despejados' },
      { id: 'materiales', text: 'Materiales almacenados de forma estable y segura' },
      { id: 'residuos', text: 'Residuos segregados en contenedores rotulados' },
      { id: 'derrames', text: 'Sin derrames ni superficies resbaladizas' },
      { id: 'senaletica', text: 'Señalética visible y legible' },
      { id: 'salidas', text: 'Salidas de emergencia y extintores accesibles' },
    ],
  },
  {
    id: 'altura',
    name: 'Trabajos en altura',
    area: 'Seguridad',
    items: [
      { id: 'permiso', text: 'Permiso de trabajo vigente y firmado' },
      { id: 'arnes', text: 'Arnés y línea de vida inspeccionados' },
      { id: 'anclaje', text: 'Puntos de anclaje identificados y resistentes' },
      { id: 'demarcacion', text: 'Área inferior demarcada y restringida' },
      { id: 'andamios', text: 'Escalas y andamios en buen estado' },
      { id: 'procedimiento', text: 'Personal informado del procedimiento de trabajo' },
    ],
  },
  {
    id: 'ambiente',
    name: 'Medio ambiente',
    area: 'Medio ambiente',
    items: [
      { id: 'resp', text: 'Residuos peligrosos en contenedores rotulados' },
      { id: 'contencion', text: 'Contención secundaria en sustancias líquidas' },
      { id: 'antiderrame', text: 'Kit antiderrame disponible y completo' },
      { id: 'hds', text: 'Hojas de datos de seguridad (HDS) disponibles' },
      { id: 'polvo', text: 'Control de polvo y ruido en la operación' },
      { id: 'retiro', text: 'Registro de retiro de residuos al día' },
    ],
  },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id);
