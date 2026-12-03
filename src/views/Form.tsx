import { useEffect, useRef, useState } from 'react';
import type { Answer, Finding, Inspection } from '../lib/types';
import { SEVERITIES } from '../lib/types';
import { templateById } from '../lib/templates';
import { deletePhoto, getPhoto, saveInspection, savePhoto, uid } from '../lib/db';
import { shrinkImage } from '../lib/image';
import { Sheet, SeverityBadge, fmtDate, useToast } from '../components/ui';
import { DUR, EASE, gsap, prefersReduced, useGSAP } from '../lib/motion';

const ANSWERS: { id: Answer; label: string; glyph: string; color: string }[] = [
  { id: 'ok', label: 'Cumple', glyph: '✓', color: 'var(--ok)' },
  { id: 'nok', label: 'No cumple', glyph: '✕', color: 'var(--bad)' },
  { id: 'na', label: 'N/A', glyph: '–', color: 'var(--muted)' },
];

function Photo({ id }: { id: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let u: string | undefined;
    let alive = true;
    getPhoto(id).then((b) => {
      if (b && alive) setUrl((u = URL.createObjectURL(b)));
    });
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [id]);
  return url ? <img src={url} alt="Foto del hallazgo" className="mt-2 max-h-48 w-full border-[1.5px] border-rule object-cover" /> : null;
}

/** Hoja inferior para crear o editar un hallazgo. */
function FindingSheet({ initial, onSave, onClose }: { initial: Finding; onSave: (f: Finding) => void; onClose: () => void }) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const blob = await shrinkImage(file);
      const id = f.photoId ?? uid();
      await savePhoto(id, blob);
      setF((p) => ({ ...p, photoId: id }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title={initial.description ? 'Editar hallazgo' : 'Nuevo hallazgo'} onClose={onClose}>
      <label className="label" htmlFor="fd">Descripción</label>
      <textarea id="fd" className="field mt-1 min-h-28" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="¿Qué viste y dónde?" />

      <p className="label mb-1.5 mt-4" id="sev-l">Severidad</p>
      <div className="seg" role="radiogroup" aria-labelledby="sev-l">
        {SEVERITIES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={f.severity === s.id} onClick={() => setF({ ...f, severity: s.id })}>
            {s.label}
          </button>
        ))}
      </div>

      {f.photoId && <Photo id={f.photoId} />}
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" aria-label="Tomar o elegir foto" onChange={(e) => pick(e.target.files?.[0])} />

      <div className="mt-5 grid grid-cols-[auto_1fr] gap-2">
        <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" />
          </svg>
          {busy ? 'Procesando…' : f.photoId ? 'Cambiar' : 'Foto'}
        </button>
        <button type="button" className="btn btn-primary" disabled={!f.description.trim()} onClick={() => onSave(f)}>
          Guardar hallazgo
        </button>
      </div>
    </Sheet>
  );
}

export function Form({ inspection, onBack, onChanged }: { inspection: Inspection; onBack: () => void; onChanged: () => void }) {
  const [insp, setInsp] = useState(inspection);
  const [editing, setEditing] = useState<Finding | null>(null);
  const [saved, setSaved] = useState(true);
  const toast = useToast();
  const timer = useRef<number | undefined>(undefined);
  const first = useRef(true);
  const tpl = templateById(insp.templateId)!;
  const readOnly = insp.status === 'completada';

  // Autoguardado local con pequeña espera (no pierde datos si se cierra la pestaña).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSaved(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      await saveInspection(insp);
      setSaved(true);
      onChanged();
    }, 350);
    return () => window.clearTimeout(timer.current);
  }, [insp]); // eslint-disable-line react-hooks/exhaustive-deps

  const answered = tpl.items.filter((i) => insp.answers[i.id]).length;
  const total = tpl.items.length;
  const pct = (answered / total) * 100;
  const nokCount = tpl.items.filter((i) => insp.answers[i.id] === 'nok').length;
  const remaining = total - answered;

  /* ---------- Movimiento (GSAP) ---------- */
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const savedRef = useRef<HTMLSpanElement>(null);
  const doneBtn = useRef<HTMLButtonElement>(null);
  const prevRemaining = useRef(remaining);
  const initialPct = useRef(pct);
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const { contextSafe } = useGSAP({ scope: root });

  // Avance: se anima con scaleX (transform), no con width, para no recalcular el layout.
  useGSAP(
    () => {
      const v = pct / 100;
      if (prefersReduced()) gsap.set(bar.current, { scaleX: v });
      else gsap.to(bar.current, { scaleX: v, duration: DUR.enter, ease: EASE.out, overwrite: 'auto' });
    },
    { dependencies: [pct], scope: root },
  );

  // Al responder el último ítem, el botón "Completar" se marca una vez: es la siguiente acción.
  useGSAP(
    () => {
      const was = prevRemaining.current;
      prevRemaining.current = remaining;
      const btn = doneBtn.current;
      if (was > 0 && remaining === 0 && btn && !prefersReduced()) {
        // .btn tiene una transición CSS en transform: se apaga durante el tween para que no peleen.
        gsap
          .timeline({ onComplete: () => gsap.set(btn, { clearProps: 'transition,transform' }) })
          .set(btn, { transition: 'none' })
          .to(btn, { scale: 1.04, duration: DUR.tap, ease: EASE.out })
          .to(btn, { scale: 1, duration: DUR.enter, ease: EASE.inOut });
      }
    },
    { dependencies: [remaining], scope: root },
  );

  // "Guardado ✓" aparece con un pequeño sello cuando termina el autoguardado.
  useGSAP(
    () => {
      if (!saved || first.current || readOnly || prefersReduced()) return;
      gsap.fromTo(savedRef.current, { scale: 1.2 }, { scale: 1, duration: DUR.tap, ease: EASE.out });
    },
    { dependencies: [saved], scope: root },
  );

  // Hallazgo recién guardado: entra deslizándose para que se vea dónde quedó.
  useGSAP(
    () => {
      if (!justAdded || prefersReduced()) return;
      const el = root.current?.querySelector(`[data-finding="${justAdded}"]`);
      if (el) gsap.from(el, { x: -12, autoAlpha: 0, duration: DUR.enter, clearProps: 'transform,opacity,visibility' });
    },
    { dependencies: [justAdded], scope: root },
  );

  // Respuesta: la barra lateral del ítem se "estampa" (crece desde el centro) y el botón se hunde.
  const stamp = contextSafe((itemId: string, btn: HTMLElement) => {
    if (prefersReduced()) return;
    const accent = root.current?.querySelector(`[data-accent="${itemId}"]`);
    if (accent) gsap.fromTo(accent, { scaleY: 0.3 }, { scaleY: 1, duration: DUR.enter, ease: EASE.out, overwrite: 'auto' });
    gsap.fromTo(btn, { scale: 0.94 }, { scale: 1, duration: DUR.tap, ease: EASE.out, clearProps: 'transform' });
  });

  const setAnswer = (itemId: string, a: Answer) => setInsp((p) => ({ ...p, answers: { ...p.answers, [itemId]: a } }));
  const allOk = () => setInsp((p) => ({ ...p, answers: { ...p.answers, ...Object.fromEntries(tpl.items.filter((i) => !p.answers[i.id]).map((i) => [i.id, 'ok' as Answer])) } }));
  const upsert = (f: Finding) => {
    setInsp((p) => ({ ...p, findings: p.findings.some((x) => x.id === f.id) ? p.findings.map((x) => (x.id === f.id ? f : x)) : [...p.findings, f] }));
    setJustAdded(f.id);
  };
  const remove = async (f: Finding) => {
    if (f.photoId) await deletePhoto(f.photoId);
    setInsp((p) => ({ ...p, findings: p.findings.filter((x) => x.id !== f.id) }));
    toast('Hallazgo eliminado');
  };
  const draft = (itemId?: string): Finding => ({ id: uid(), itemId, description: '', severity: 'media', closed: false });

  // Función de render (no componente interno): un componente definido dentro de Form sería un tipo
  // nuevo en cada render y React desmontaría las filas, recargando sus fotos en cada tecla.
  const findingRow = (f: Finding) => (
    <div key={f.id} data-finding={f.id} className="mt-3 border-l-4 border-rule bg-[color-mix(in_srgb,var(--hi)_10%,var(--paper))] p-3">
      <div className="flex items-center justify-between gap-2">
        <SeverityBadge s={f.severity} />
        {!readOnly && (
          <div className="flex gap-1">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(f)}>Editar</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(f)}>Quitar</button>
          </div>
        )}
      </div>
      <p className="mt-2 text-sm leading-snug">{f.description}</p>
      {f.photoId && <Photo id={f.photoId} />}
    </div>
  );

  const general = insp.findings.filter((f) => !f.itemId);

  return (
    <div ref={root}>
      {/* Barra superior fija con avance */}
      <div className="sticky top-0 z-20 border-b-2 border-rule bg-bg px-4 pb-3 pt-4">
        <div className="flex items-center gap-3">
          <button type="button" className="btn btn-ghost btn-sm !px-2" onClick={onBack} aria-label="Volver a inspecciones">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="display truncate text-[1.7rem] uppercase">{tpl.name}</h1>
            <p className="truncate text-xs text-muted">{insp.site} · {fmtDate(insp.date)} · {insp.inspector}</p>
          </div>
          <span ref={savedRef} className="inline-block shrink-0 font-mono text-xs" aria-live="polite" style={{ color: saved ? 'var(--ok)' : 'var(--muted)' }}>
            {readOnly ? 'Lista' : saved ? 'Guardado ✓' : 'Guardando…'}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-3 flex-1 border-[1.5px] border-rule bg-paper" role="progressbar" aria-valuenow={answered} aria-valuemin={0} aria-valuemax={total} aria-label="Ítems respondidos">
            {/* Valor inicial fijo: después solo GSAP escribe el transform (si React lo hiciera, pisaría la animación). */}
            <div ref={bar} className="h-full origin-left bg-hi" style={{ transform: `scaleX(${initialPct.current / 100})` }} />
          </div>
          <span className="font-mono text-xs">{answered}/{total}</span>
        </div>
      </div>

      <ol className="px-4 pb-6 pt-2">
        {tpl.items.map((item, idx) => {
          const a = insp.answers[item.id];
          const accent = ANSWERS.find((o) => o.id === a)?.color ?? 'var(--line)';
          const itemFindings = insp.findings.filter((f) => f.itemId === item.id);
          return (
            <li key={item.id} className="row relative py-4 pl-4">
              <span aria-hidden data-accent={item.id} className="absolute inset-y-3 left-0 w-1.5 transition-colors" style={{ background: accent }} />
              <p className="text-[15px] leading-snug">
                <span className="mr-2 font-mono text-xs font-medium text-muted">{String(idx + 1).padStart(2, '0')}</span>
                {item.text}
              </p>
              <div className="seg mt-3" role="radiogroup" aria-label={item.text}>
                {ANSWERS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={a === o.id}
                    disabled={readOnly}
                    onClick={(e) => {
                      if (a !== o.id) stamp(item.id, e.currentTarget);
                      setAnswer(item.id, o.id);
                    }}
                    style={a === o.id ? { background: o.color, color: 'var(--paper)' } : undefined}
                  >
                    <span aria-hidden>{o.glyph}</span>
                    {o.label}
                  </button>
                ))}
              </div>
              {a === 'nok' && (
                <>
                  {itemFindings.map(findingRow)}
                  {!readOnly && (
                    <button type="button" className="btn btn-danger btn-sm mt-3 w-full !border-dashed" onClick={() => setEditing(draft(item.id))}>
                      + Registrar hallazgo
                    </button>
                  )}
                </>
              )}
            </li>
          );
        })}

        <li className="row py-4">
          <p className="label !text-ink">Hallazgos generales</p>
          {general.map(findingRow)}
          {!readOnly && (
            <button type="button" className="btn btn-sm mt-3 w-full !border-dashed" onClick={() => setEditing(draft())}>
              + Hallazgo general
            </button>
          )}
        </li>
      </ol>

      {!readOnly && (
        <div className="sticky bottom-16 z-20 border-t-2 border-rule bg-bg px-4 py-3">
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button type="button" className="btn" onClick={allOk} disabled={remaining === 0} title="Marca como cumple los ítems sin responder">
              Todo cumple
            </button>
            <button
              ref={doneBtn}
              type="button"
              className="btn btn-primary"
              disabled={remaining > 0}
              onClick={async () => {
                const done: Inspection = { ...insp, status: 'completada', exported: false };
                await saveInspection(done);
                setInsp(done);
                onChanged();
                toast(nokCount ? `Completada · ${insp.findings.length} hallazgo(s)` : 'Inspección completada ✓');
                onBack();
              }}
            >
              {remaining > 0 ? `Faltan ${remaining}` : 'Completar inspección'}
            </button>
          </div>
        </div>
      )}

      {editing && (
        <FindingSheet
          key={editing.id}
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={(f) => {
            upsert(f);
            setEditing(null);
            toast('Hallazgo guardado');
          }}
        />
      )}
    </div>
  );
}
