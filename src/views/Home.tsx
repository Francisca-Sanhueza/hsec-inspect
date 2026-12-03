import { useMemo, useRef, useState } from 'react';
import { useReveal } from '../lib/motion';
import type { Inspection } from '../lib/types';
import { TEMPLATES, templateById } from '../lib/templates';
import { Header, Sheet, fmtPct, toneOf } from '../components/ui';
import { compliance } from '../lib/kpi';

type Filter = 'todas' | 'curso' | 'completadas';

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const t = new Date();
  const days = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  return d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
};

export function Home({
  inspections,
  onOpen,
  onCreate,
  onLoadDemo,
}: {
  inspections: Inspection[];
  onOpen: (id: string) => void;
  onCreate: (templateId: string, site: string, inspector: string) => void;
  onLoadDemo: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<Filter>('todas');
  const [tpl, setTpl] = useState(TEMPLATES[0].id);
  const [site, setSite] = useState(localStorage.getItem('site') ?? '');
  const [who, setWho] = useState(localStorage.getItem('inspector') ?? '');

  const drafts = inspections.filter((i) => i.status === 'borrador');
  const shown = useMemo(
    () => inspections.filter((i) => (filter === 'todas' ? true : filter === 'curso' ? i.status === 'borrador' : i.status === 'completada')),
    [inspections, filter],
  );
  const groups = useMemo(() => {
    const m = new Map<string, Inspection[]>();
    for (const i of shown.slice(0, 40)) {
      const k = dayLabel(i.date);
      m.set(k, [...(m.get(k) ?? []), i]);
    }
    return [...m.entries()];
  }, [shown]);

  const close = () => setCreating(false);
  const root = useRef<HTMLDivElement>(null);
  // La lista entra escalonada al abrir la vista y otra vez al cambiar de filtro (confirma el cambio).
  useReveal(root, [filter, inspections.length > 0]);

  return (
    <div ref={root}>
      <Header title="Inspecciones" sub="Funciona sin conexión. Los datos quedan en tu dispositivo." />

      <div className="px-4">
        <button type="button" className="btn btn-primary w-full !min-h-14 !text-xl" onClick={() => setCreating(true)}>
          + Nueva inspección
        </button>
      </div>

      {inspections.length > 0 && (
        <div className="mt-5 px-4">
          <div className="seg" role="group" aria-label="Filtrar inspecciones">
            {(
              [
                ['todas', `Todas ${inspections.length}`],
                ['curso', `En curso ${drafts.length}`],
                ['completadas', `Listas ${inspections.length - drafts.length}`],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {inspections.length === 0 && (
        <div data-reveal className="mx-4 mt-6 border-[1.5px] border-dashed border-rule p-5">
          <p className="display text-3xl uppercase">Sin inspecciones</p>
          <p className="mt-2 text-sm text-muted">Crea la primera, o carga datos de ejemplo (100 % sintéticos) para recorrer la app.</p>
          <button type="button" className="btn mt-4" onClick={onLoadDemo}>
            Cargar datos de ejemplo
          </button>
        </div>
      )}

      <div className="mt-6 space-y-6 px-4 pb-4">
        {groups.map(([label, list]) => (
          <section key={label} aria-label={label}>
            <h2 className="label mb-1 first-letter:uppercase">{label}</h2>
            <ul>
              {list.map((i) => {
                const c = i.status === 'completada' ? compliance([i]) : null;
                const open = i.findings.filter((f) => !f.closed).length;
                return (
                  <li key={i.id} data-reveal className="row">
                    <button type="button" onClick={() => onOpen(i.id)} className="flex w-full items-center gap-4 py-3.5 text-left active:bg-[color-mix(in_srgb,var(--hi)_30%,transparent)]">
                      <div className="w-[5rem] shrink-0">
                        {i.status === 'borrador' ? (
                          <span className="inline-block border-[1.5px] border-rule bg-hi px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[var(--on-hi)]" style={{ borderRadius: 2 }}>
                            En curso
                          </span>
                        ) : (
                          <span className="num block text-[2.2rem] leading-none" style={{ color: toneOf(c) }}>
                            {fmtPct(c)}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{templateById(i.templateId)?.name}</p>
                        <p className="truncate text-sm text-muted">
                          {i.site} · {i.inspector}
                          {i.demo ? ' · ejemplo' : ''}
                        </p>
                        {i.status === 'completada' && (
                          <p className="mt-0.5 font-mono text-xs" style={{ color: open ? 'var(--warn)' : 'var(--muted)' }}>
                            {open ? `${open} hallazgo${open > 1 ? 's' : ''} abierto${open > 1 ? 's' : ''}` : 'sin hallazgos'}
                          </p>
                        )}
                      </div>
                      <span aria-hidden className="shrink-0 text-lg">→</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {shown.length > 40 && <p className="text-center text-xs text-muted">Mostrando las 40 más recientes.</p>}
        {inspections.length > 0 && shown.length === 0 && <p className="py-8 text-center text-sm text-muted">No hay inspecciones en este filtro.</p>}
      </div>

      {creating && (
        <Sheet title="Nueva inspección" onClose={close}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              localStorage.setItem('site', site);
              localStorage.setItem('inspector', who);
              close();
              onCreate(tpl, site.trim(), who.trim());
            }}
          >
            <fieldset>
              <legend className="label mb-2">Plantilla</legend>
              <div role="radiogroup" className="border-[1.5px] border-rule">
                {TEMPLATES.map((t, n) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={tpl === t.id}
                    onClick={() => setTpl(t.id)}
                    className={`flex w-full items-center justify-between gap-3 px-3 py-3 text-left aria-checked:bg-hi aria-checked:text-[var(--on-hi)] ${n ? 'border-t border-line' : ''}`}
                  >
                    <span>
                      <span className="block font-semibold">{t.name}</span>
                      <span className="font-mono text-xs opacity-75">{t.area} · {t.items.length} ítems</span>
                    </span>
                    <span aria-hidden className="grid size-5 shrink-0 place-items-center border-[1.5px] border-current text-sm leading-none">
                      {tpl === t.id ? '✓' : ''}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>
            <div>
              <label className="label" htmlFor="site">Sitio o área</label>
              <input id="site" className="field mt-1" required value={site} onChange={(e) => setSite(e.target.value)} placeholder="Ej.: Bodega Central" autoComplete="off" />
            </div>
            <div>
              <label className="label" htmlFor="who">Inspector/a</label>
              <input id="who" className="field mt-1" required value={who} onChange={(e) => setWho(e.target.value)} placeholder="Tu nombre" autoComplete="name" />
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn" onClick={close}>Cancelar</button>
              <button type="submit" className="btn btn-primary flex-1">Comenzar</button>
            </div>
          </form>
        </Sheet>
      )}
    </div>
  );
}
