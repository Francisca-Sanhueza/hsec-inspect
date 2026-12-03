import { useMemo, useRef, type ReactNode } from 'react';
import type { Inspection } from '../lib/types';
import { SEVERITIES } from '../lib/types';
import { templateById } from '../lib/templates';
import { summarize } from '../lib/kpi';
import { BigCompliance, Header, SeverityBadge, Stat, fmtPct, fmtShort } from '../components/ui';
import { HBars, SeverityBar, TrendChart } from '../components/Charts';
import { DUR, MOTION, ScrollTrigger, gsap, useGSAP } from '../lib/motion';

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section data-block className="mt-5 rounded-2xl border border-line bg-paper p-4" aria-labelledby={id}>
      <h2 id={id} className="label mb-3 !text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Dashboard({ inspections, onLoadDemo, onOpen }: { inspections: Inspection[]; onLoadDemo: () => void; onOpen: (id: string) => void }) {
  const s = useMemo(() => summarize(inspections), [inspections]);
  const root = useRef<HTMLDivElement>(null);

  /*
    Coreografía del panel:
    1) arriba (anillo y cifras) entra de inmediato; el anillo se dibuja y las cifras cuentan solas.
    2) cada bloque de abajo espera a aparecer en pantalla (ScrollTrigger, una sola vez): entra y
       luego sus barras "se llenan" desde la base (horizontales desde la izquierda, columnas desde abajo).
  */
  useGSAP(
    () => {
      if (!root.current) return; // estado vacío: sin datos que animar (y sin scope, los selectores serían globales)
      const mm = gsap.matchMedia();
      mm.add(MOTION.motion, () => {
        gsap.from('[data-reveal]', { y: 12, autoAlpha: 0, stagger: 0.07, clearProps: 'transform,opacity,visibility' });
        gsap.utils.toArray<HTMLElement>('[data-block]').forEach((block) => {
          gsap
            .timeline({ scrollTrigger: { trigger: block, start: 'top 90%', once: true } })
            .from(block, { y: 24, autoAlpha: 0, duration: DUR.enter, clearProps: 'transform,opacity,visibility' })
            .from(block.querySelectorAll('[data-bar-x]'), { scaleX: 0, transformOrigin: 'left center', duration: DUR.data, stagger: 0.04 }, 0.1)
            .from(block.querySelectorAll('[data-bar-y]'), { scaleY: 0, transformOrigin: '50% 100%', duration: DUR.data, stagger: 0.05 }, 0.1);
        });
        // Las posiciones dependen de fuentes y del anillo: recalcular cuando todo cargó.
        document.fonts?.ready.then(() => ScrollTrigger.refresh());
      });
    },
    { scope: root, dependencies: [s.inspections], revertOnUpdate: true },
  );

  if (s.inspections === 0) {
    return (
      <>
        <Header title="Panel" sub="Indicadores calculados en tu dispositivo." />
        <div className="mx-4 rounded-2xl border border-dashed border-line bg-paper p-5">
          <p className="display text-2xl">Aún no hay datos</p>
          <p className="mt-2 text-sm text-muted">Completa una inspección o carga datos de ejemplo para ver el panel.</p>
          <button type="button" className="btn btn-primary mt-4" onClick={onLoadDemo}>
            Cargar datos de ejemplo
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <Header title="Panel" sub="Indicadores calculados en tu dispositivo." />
      <div ref={root} className="px-4 pb-4">
        <div data-reveal>
          <BigCompliance value={s.compliance} label="Cumplimiento general" />
          <p className="mt-1 text-sm">
            <b className="font-semibold">Últimos 7 días: {fmtPct(s.last7.compliance)}</b>
            {s.last7.delta != null && (
              <span className="ml-2 font-mono" style={{ color: s.last7.delta >= 0 ? 'var(--ok)' : 'var(--bad)' }}>
                {s.last7.delta >= 0 ? '▲' : '▼'} {Math.abs(s.last7.delta).toFixed(1)} pts
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-muted">
            {s.last7.inspections} inspección{s.last7.inspections === 1 ? '' : 'es'} esta semana. Cumplimiento = cumple / (cumple + no cumple); N/A no cuenta.
          </p>
        </div>

        <div data-reveal className="mt-6 grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-paper">
          <Stat label="Inspecciones" value={s.inspections} />
          <Stat label="Abiertos" value={s.openFindings} tone={s.openFindings ? 'var(--warn)' : undefined} />
          <Stat label="Críticos" value={s.criticalOpen} tone={s.criticalOpen ? 'var(--bad)' : 'var(--ok)'} />
        </div>

        {s.attention.length > 0 && (
          <Block id="att" title="Requiere atención">
            <ul>
              {s.attention.map(({ f, i }) => (
                <li key={f.id} className="row">
                  <button type="button" onClick={() => onOpen(i.id)} className="flex w-full items-start gap-3 py-3 text-left active:bg-[color-mix(in_srgb,var(--hi)_30%,transparent)]">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <SeverityBadge s={f.severity} />
                        <span className="font-mono text-xs text-muted">
                          {i.site} · {fmtShort(i.date)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[15px] leading-snug">{f.description}</p>
                      <p className="mt-0.5 text-xs text-muted">{templateById(i.templateId)?.name}</p>
                    </div>
                    <span aria-hidden className="pt-1">→</span>
                  </button>
                </li>
              ))}
            </ul>
          </Block>
        )}

        <Block id="trend" title="Cumplimiento por semana">
          <TrendChart data={s.weekly} />
        </Block>

        <Block id="sev" title="Hallazgos por severidad · abiertos/total">
          <SeverityBar
            rows={SEVERITIES.slice()
              .reverse()
              .map((sv) => {
                const row = s.bySeverity.find((x) => x.severity === sv.id)!;
                return { severity: sv.id, label: sv.label, open: row.open, total: row.total };
              })}
          />
          <p className="mt-2 text-xs text-muted">Sólido = abierto. Rayado = cerrado.</p>
        </Block>

        <Block id="tpl" title="Cumplimiento por plantilla">
          <HBars
            rows={s.byTemplate.map((t) => ({
              label: `${t.name} (${t.count})`,
              value: t.compliance ?? 0,
              max: 100,
              color: 'var(--ink)',
              right: fmtPct(t.compliance),
            }))}
          />
        </Block>
      </div>
    </>
  );
}
