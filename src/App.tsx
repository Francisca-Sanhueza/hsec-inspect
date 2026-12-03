import { useCallback, useEffect, useRef, useState } from 'react';
import { DUR, EASE, gsap, prefersReduced, useGSAP } from './lib/motion';
import type { Inspection } from './lib/types';
import { bulkSave, clearInspections, getInspection, listInspections, saveInspection, uid } from './lib/db';
import { buildDemo } from './lib/seed';
import { ToastProvider, useOnline, useTheme, useToast } from './components/ui';
import { Home } from './views/Home';
import { Form } from './views/Form';
import { Dashboard } from './views/Dashboard';
import { Data } from './views/Data';

type View = { name: 'home' | 'dashboard' | 'data' } | { name: 'form'; inspection: Inspection };

const TABS = [
  { id: 'home', label: 'Inspecciones' },
  { id: 'dashboard', label: 'Panel' },
  { id: 'data', label: 'Datos' },
] as const;

/*
  Símbolo "Visor" (diseñado en Claude Design; fuente en brand/logo.svg): esquinas de encuadre
  (mirar en terreno) y un visto (dejar constancia). Toma los colores del tema. Al abrir la app,
  el encuadre se cierra y el visto se traza una vez (DrawSVG).
*/
function Logo() {
  const ref = useRef<SVGSVGElement>(null);
  useGSAP(
    () => {
      if (prefersReduced()) return;
      gsap
        .timeline({ delay: 0.1 })
        .from('[data-corner]', { drawSVG: '50% 50%', duration: DUR.enter, stagger: 0.04 })
        .from('[data-check]', { drawSVG: '0%', duration: DUR.enter }, '-=0.12');
    },
    { scope: ref },
  );
  const corners = ['M14 25V19a5 5 0 0 1 5-5h6', 'M39 14h6a5 5 0 0 1 5 5v6', 'M50 39v6a5 5 0 0 1-5 5h-6', 'M25 50h-6a5 5 0 0 1-5-5v-6'];
  return (
    <svg ref={ref} viewBox="0 0 64 64" className="size-9" aria-hidden fill="none" stroke="var(--on-hi)" strokeLinecap="round" strokeLinejoin="round">
      <rect width="64" height="64" rx="16" fill="var(--hi)" stroke="none" />
      {corners.map((d) => (
        <path key={d} data-corner d={d} strokeWidth="4.5" />
      ))}
      <path data-check d="M22 32.5l7 7 13.5-14" strokeWidth="5.5" />
    </svg>
  );
}

function Shell() {
  const [view, setView] = useState<View>({ name: 'home' });
  const [list, setList] = useState<Inspection[]>([]);
  const online = useOnline();
  const { theme, toggle } = useTheme();
  const toast = useToast();

  const go = (v: View) => {
    setView(v);
    window.scrollTo({ top: 0 });
  };
  const refresh = useCallback(async () => setList(await listInspections()), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const loadDemo = async () => {
    await clearInspections(true);
    await bulkSave(buildDemo());
    await refresh();
    toast('Datos de ejemplo cargados');
  };

  const open = async (id: string) => {
    const i = await getInspection(id);
    if (i) go({ name: 'form', inspection: i });
  };

  const create = async (templateId: string, site: string, inspector: string) => {
    const i: Inspection = {
      id: uid(),
      templateId,
      site,
      inspector,
      date: new Date().toISOString(),
      answers: {},
      findings: [],
      status: 'borrador',
      exported: false,
      updatedAt: Date.now(),
    };
    await saveInspection(i);
    await refresh();
    go({ name: 'form', inspection: i });
  };

  const tab = view.name === 'form' ? 'home' : view.name;
  const tabIndex = TABS.findIndex((t) => t.id === tab);
  const tabsRef = useRef<HTMLUListElement>(null);
  const indicator = useRef<HTMLLIElement>(null);
  const firstIndex = useRef(tabIndex);

  useGSAP(
    () => {
      const x = `${tabIndex * 100}%`;
      if (prefersReduced()) gsap.set(indicator.current, { x });
      else gsap.to(indicator.current, { x, duration: DUR.enter, ease: EASE.inOut, overwrite: 'auto' });
    },
    { dependencies: [tabIndex], scope: tabsRef },
  );

  // Cambio de vista: fundido corto del contenido (reemplaza View Transitions, que congelaba la
  // pantalla en una captura y ocultaba el deslizamiento del indicador).
  const mainRef = useRef<HTMLElement>(null);
  const viewKey = view.name === 'form' ? `form:${view.inspection.id}` : view.name;
  const prevView = useRef(viewKey);
  useGSAP(
    () => {
      // Comparar con la vista anterior (y no con un "primera vez") resiste el doble montaje de StrictMode.
      if (prevView.current === viewKey) return;
      prevView.current = viewKey;
      if (!prefersReduced()) gsap.from(mainRef.current, { autoAlpha: 0, duration: DUR.tap, ease: 'none', clearProps: 'opacity,visibility' });
    },
    { dependencies: [viewKey] },
  );

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:bg-hi focus:px-3 focus:py-2 focus:text-[var(--on-hi)]">
        Saltar al contenido
      </a>

      {/* Barra superior: marca, conexión y tema */}
      {view.name !== 'form' && (
        <div className="flex items-center justify-between gap-2 px-4 pt-4">
          <div className="flex items-center gap-2.5">
            <Logo />
            <span className="display text-xl">
              Inspecta<span className="text-hi">HSEC</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span role="status" className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 font-mono text-[11px] uppercase">
              <span aria-hidden className="size-2 rounded-full" style={{ background: online ? 'var(--ok)' : 'var(--warn)' }} />
              {online ? 'En línea' : 'Sin conexión'}
            </span>
            <button
              type="button"
              onClick={toggle}
              className="btn btn-sm !min-h-9 !w-9 !rounded-full !p-0"
              aria-label={theme === 'light' ? 'Cambiar a tema nocturno' : 'Cambiar a tema claro (para sol)'}
            >
              <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden>
                {theme === 'light' ? <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /> : <path d="M12 4V2m0 20v-2M4 12H2m20 0h-2M5.6 5.6 4.2 4.2m15.6 15.6-1.4-1.4M18.4 5.6l1.4-1.4M4.2 19.8l1.4-1.4M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z" />}
              </svg>
            </button>
          </div>
        </div>
      )}

      <main ref={mainRef} className="flex-1 pb-28 outline-none" id="main" tabIndex={-1}>
        {view.name === 'home' && <Home inspections={list} onOpen={open} onCreate={create} onLoadDemo={loadDemo} />}
        {view.name === 'form' && <Form key={view.inspection.id} inspection={view.inspection} onBack={() => go({ name: 'home' })} onChanged={refresh} />}
        {view.name === 'dashboard' && <Dashboard inspections={list} onLoadDemo={loadDemo} onOpen={open} />}
        {view.name === 'data' && <Data inspections={list} onChanged={refresh} onLoadDemo={loadDemo} />}
      </main>

      {/* Barra flotante: se separa del borde y del contenido, como una pieza propia. */}
      <nav aria-label="Principal" className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
        <ul ref={tabsRef} className="relative grid grid-cols-3 rounded-[20px] border border-line bg-paper p-1" style={{ boxShadow: 'var(--shadow)' }}>
          {/* Indicador de pestaña: un solo bloque índigo que se desliza a la pestaña activa (GSAP). */}
          <li
            aria-hidden
            ref={indicator}
            className="pointer-events-none absolute inset-y-1 left-1 rounded-2xl bg-hi"
            style={{ width: 'calc((100% - 8px) / 3)', transform: `translateX(${firstIndex.current * 100}%)` }}
          />
          {TABS.map((t, n) => (
            <li key={t.id} className="relative">
              <button
                type="button"
                aria-current={tab === t.id ? 'page' : undefined}
                onClick={() => go({ name: t.id })}
                className="display flex min-h-14 w-full flex-col items-start justify-center gap-1 rounded-2xl px-3 text-left text-base text-muted transition-colors aria-[current=page]:text-[var(--on-hi)]"
              >
                <span className="font-mono text-[10px] font-medium tracking-wider">{String(n + 1).padStart(2, '0')}</span>
                {t.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}
