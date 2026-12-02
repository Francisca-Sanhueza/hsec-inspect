import { useMemo, type CSSProperties, type ReactNode } from 'react';
import type { Inspection } from '../lib/types';
import { SEVERITIES } from '../lib/types';
import { templateById } from '../lib/templates';
import { summarize } from '../lib/kpi';
import { BigCompliance, Header, SeverityBadge, Stat, fmtPct, fmtShort } from '../components/ui';
import { HBars, SeverityBar, TrendChart } from '../components/Charts';

const stagger = (i: number) => ({ '--i': i }) as CSSProperties;

function Block({ id, title, i, children }: { id: string; title: string; i: number; children: ReactNode }) {
  return (
    <section className="rise mt-8" style={stagger(i)} aria-labelledby={id}>
      <h2 id={id} className="label mb-2 flex items-center gap-3 !text-ink">
        {title}
        <span aria-hidden className="h-px flex-1 bg-rule" />
      </h2>
      {children}
    </section>
  );
}

export function Dashboard({ inspections, onLoadDemo, onOpen }: { inspections: Inspection[]; onLoadDemo: () => void; onOpen: (id: string) => void }) {
  const s = useMemo(() => summarize(inspections), [inspections]);

  if (s.inspections === 0) {
    return (
      <>
        <Header title="Panel" sub="Indicadores calculados en tu dispositivo." />
        <div className="rise mx-4 border-[1.5px] border-dashed border-rule p-5">
          <p className="display text-3xl uppercase">Aún no hay datos</p>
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
      <div className="px-4 pb-4">
        <div className="rise" style={stagger(0)}>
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

        <div className="rise mt-6 grid grid-cols-3 divide-x divide-line border-y-2 border-rule" style={stagger(1)}>
          <Stat label="Inspecciones" value={s.inspections} />
          <Stat label="Abiertos" value={s.openFindings} tone={s.openFindings ? 'var(--warn)' : undefined} />
          <Stat label="Críticos" value={s.criticalOpen} tone={s.criticalOpen ? 'var(--bad)' : 'var(--ok)'} />
        </div>

        {s.attention.length > 0 && (
          <Block id="att" title="Requiere atención" i={2}>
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

        <Block id="trend" title="Cumplimiento por semana" i={3}>
          <TrendChart data={s.weekly} />
        </Block>

        <Block id="sev" title="Hallazgos por severidad · abiertos/total" i={4}>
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

        <Block id="tpl" title="Cumplimiento por plantilla" i={5}>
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
