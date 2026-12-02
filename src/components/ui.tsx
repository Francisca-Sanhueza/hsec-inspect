import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Severity } from '../lib/types';

/* ---------- Conexión y tema ---------- */
export function useOnline() {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return on;
}

export function useTheme() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  const toggle = useCallback(() => {
    const next = theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', next === 'dark' ? '#121110' : '#efece3');
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* modo privado */
    }
    setTheme(next);
  }, [theme]);
  return { theme, toggle };
}

/** Cambio de vista con View Transitions cuando el navegador lo soporta. */
export function transition(fn: () => void) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) d.startViewTransition(fn);
  else fn();
}

/* ---------- Formato ---------- */
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
export const fmtShort = (iso: string) => new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: 'short' });
export const fmtPct = (v: number | null) => (v == null ? '—' : `${v.toFixed(0)}%`);
export const toneOf = (v: number | null) => (v == null ? 'var(--muted)' : v >= 90 ? 'var(--ok)' : v >= 75 ? 'var(--warn)' : 'var(--bad)');

/* ---------- Severidad: color + nivel (barras) + palabra ---------- */
const SEV: Record<Severity, { label: string; color: string; level: number }> = {
  baja: { label: 'Baja', color: 'var(--info)', level: 1 },
  media: { label: 'Media', color: 'var(--warn)', level: 2 },
  alta: { label: 'Alta', color: 'color-mix(in srgb, var(--warn) 40%, var(--bad))', level: 3 },
  critica: { label: 'Crítica', color: 'var(--bad)', level: 4 },
};
export const sevColor = (s: Severity) => SEV[s].color;

export function SeverityBadge({ s }: { s: Severity }) {
  const st = SEV[s];
  return (
    <span className="inline-flex items-center gap-2 border-[1.5px] px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider" style={{ color: st.color, borderColor: st.color, borderRadius: 2 }}>
      <span aria-hidden className="flex items-end gap-px">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className="w-[3px]" style={{ height: 4 + n * 2, background: n <= st.level ? 'currentColor' : 'transparent', outline: n <= st.level ? 'none' : '1px solid currentColor', outlineOffset: -1 }} />
        ))}
      </span>
      {st.label}
    </span>
  );
}

/* ---------- Contador animado ---------- */
export function useCountUp(target: number, ms = 700) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setV(target);
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setV(a + (target - a) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/** Cifra grande de cumplimiento + regla graduada (marca los umbrales 75 y 90 %). */
export function BigCompliance({ value, label }: { value: number | null; label: string }) {
  const shown = useCountUp(value ?? 0);
  const tone = toneOf(value);
  return (
    <div role="img" aria-label={`${label}: ${fmtPct(value)}`}>
      <p className="label">{label}</p>
      <p className="num mt-1 flex items-baseline gap-1 leading-none" style={{ color: tone, fontSize: '6.5rem' }}>
        {value == null ? '—' : shown.toFixed(0)}
        <span className="text-5xl">%</span>
      </p>
      <div className="relative mt-3 h-3 border-[1.5px] border-rule" aria-hidden>
        <div className="grow absolute inset-y-0 left-0" style={{ width: `${value ?? 0}%`, background: tone }} />
        {[75, 90].map((m) => (
          <span key={m} className="absolute -bottom-4 top-0 border-l border-rule" style={{ left: `${m}%` }}>
            <span className="absolute left-1 top-4 font-mono text-[10px] text-muted">{m}</span>
          </span>
        ))}
      </div>
      <div className="h-4" />
    </div>
  );
}

/* ---------- Indicador: cifra + rótulo, separado por regla ---------- */
export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="px-3 py-3">
      <p className="num text-5xl leading-none" style={{ color: tone }}>
        {value}
      </p>
      <p className="label mt-1.5">{label}</p>
    </div>
  );
}

/* ---------- Encabezado de pantalla ---------- */
export function Header({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="px-4 pb-4 pt-6">
      <div className="flex items-end justify-between gap-3">
        <h1 className="display text-[3rem] uppercase">{title}</h1>
        {right}
      </div>
      {sub && <p className="mt-2 text-sm text-muted">{sub}</p>}
      <div className="mt-3 h-[3px] bg-rule" aria-hidden />
    </header>
  );
}

/* ---------- Avisos (toast) ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ id: number; text: string } | null>(null);
  const t = useRef<number | undefined>(undefined);
  const show = useCallback((text: string) => {
    window.clearTimeout(t.current);
    setMsg({ id: Date.now(), text });
    t.current = window.setTimeout(() => setMsg(null), 2600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4">
        {msg && (
          <div
            key={msg.id}
            className="flex items-center gap-2 border-2 border-rule bg-ink px-4 py-2.5 text-sm font-semibold text-bg"
            style={{ animation: 'toast 0.2s cubic-bezier(0.2,0.8,0.2,1) both', borderRadius: 3, boxShadow: '3px 3px 0 var(--hi)' }}
          >
            <span aria-hidden className="size-2 bg-hi" />
            {msg.text}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Hoja inferior accesible (diálogo modal) ---------- */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    const focusables = () => el.querySelectorAll<HTMLElement>('button,[href],input,textarea,select,[tabindex]:not([tabindex="-1"])');
    (el.querySelector('textarea,input') as HTMLElement | null ?? focusables()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const f = [...focusables()].filter((x) => !x.hasAttribute('disabled'));
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus();
    };
  }, [onClose]);

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="sheet">
        <h2 className="display mb-4 text-[2rem] uppercase">{title}</h2>
        {children}
      </div>
    </>
  );
}
