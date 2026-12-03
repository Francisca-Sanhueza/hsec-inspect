import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Severity } from '../lib/types';
import { DUR, EASE, Draggable, gsap, prefersReduced, useGSAP, useSplitTitle } from '../lib/motion';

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
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', next === 'dark' ? '#0b0e16' : '#f4f5f8');
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* modo privado */
    }
    setTheme(next);
  }, [theme]);
  return { theme, toggle };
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
    <span
      className="inline-flex items-center gap-2 rounded-full px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider"
      style={{ color: st.color, background: `color-mix(in srgb, ${st.color} 12%, transparent)` }}
    >
      <span aria-hidden className="flex items-end gap-px">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className="w-[3px] rounded-[1px]" style={{ height: 4 + n * 2, background: n <= st.level ? 'currentColor' : 'color-mix(in srgb, currentColor 25%, transparent)' }} />
        ))}
      </span>
      {st.label}
    </span>
  );
}

/* ---------- Control segmentado con indicador deslizante ---------- */
export type SegOption<T extends string> = { id: T; label: ReactNode; color?: string; onColor?: string };

/**
 * Un solo bloque de color (el indicador) viaja a la opción elegida con GSAP. Si la opción tiene
 * color propio (Cumple, No cumple…), el indicador lo toma; el texto encima cambia a su color de
 * contraste. Sin opción elegida, el indicador no se ve.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  labelledBy,
  mode = 'radio',
  disabled,
}: {
  options: SegOption<T>[];
  value: T | undefined;
  onChange: (id: T, el: HTMLButtonElement) => void;
  label?: string;
  labelledBy?: string;
  mode?: 'radio' | 'pressed';
  disabled?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const ind = useRef<HTMLDivElement>(null);
  const idx = options.findIndex((o) => o.id === value);
  const prevIdx = useRef(idx);
  const initial = useRef(idx);
  const current = idx >= 0 ? options[idx] : undefined;

  useGSAP(
    () => {
      const el = ind.current!;
      const was = prevIdx.current;
      prevIdx.current = idx;
      if (idx < 0) return void gsap.set(el, { autoAlpha: 0 });
      if (prefersReduced() || was === idx) return void gsap.set(el, { xPercent: idx * 100, autoAlpha: 1, scale: 1 });
      if (was < 0) {
        gsap.set(el, { xPercent: idx * 100 });
        gsap.fromTo(el, { autoAlpha: 0, scale: 0.85 }, { autoAlpha: 1, scale: 1, duration: DUR.tap });
      } else gsap.to(el, { xPercent: idx * 100, duration: DUR.enter, ease: EASE.out, overwrite: 'auto' });
    },
    { dependencies: [idx], scope: root },
  );

  return (
    <div ref={root} className="seg" role={mode === 'radio' ? 'radiogroup' : 'group'} aria-label={label} aria-labelledby={labelledBy}>
      <div
        ref={ind}
        aria-hidden
        className="seg-indicator"
        style={{
          width: `calc((100% - 8px) / ${options.length})`,
          background: current?.color ?? 'var(--ink)',
          transform: `translateX(${Math.max(0, initial.current) * 100}%)`,
          opacity: initial.current < 0 ? 0 : 1,
        }}
      />
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role={mode === 'radio' ? 'radio' : undefined}
            aria-checked={mode === 'radio' ? on : undefined}
            aria-pressed={mode === 'pressed' ? on : undefined}
            disabled={disabled}
            onClick={(e) => onChange(o.id, e.currentTarget)}
            style={on ? { color: o.onColor ?? 'var(--paper)' } : undefined}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Contador animado ---------- */
/**
 * Cifra que cuenta hasta `value` con GSAP. Escribe el texto directo en el nodo (sin re-render por
 * cuadro) y parte desde el valor anterior, así un cambio de 80 a 84 no vuelve a contar desde 0.
 */
export function CountUp({ value, decimals = 0, duration = DUR.data }: { value: number; decimals?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef(0);
  useGSAP(
    () => {
      const el = ref.current!;
      const fmt = (n: number) => n.toFixed(decimals);
      if (prefersReduced()) {
        el.textContent = fmt(value);
        last.current = value;
        return;
      }
      const o = { n: last.current };
      gsap.to(o, {
        n: value,
        duration,
        ease: EASE.out,
        onUpdate: () => {
          el.textContent = fmt(o.n);
        },
        onComplete: () => {
          last.current = value;
        },
      });
    },
    { dependencies: [value] },
  );
  return <span ref={ref}>{(0).toFixed(decimals)}</span>;
}

/* ---------- Anillo de cumplimiento (DrawSVG) ---------- */
// Círculo como trazado que parte arriba (12 en punto) y avanza en sentido horario.
const RING = 'M100,16 a84,84 0 1,1 0,168 a84,84 0 1,1 0,-168';
const tick = (pct: number) => {
  const a = ((pct * 3.6 - 90) * Math.PI) / 180;
  return { x1: 100 + 70 * Math.cos(a), y1: 100 + 70 * Math.sin(a), x2: 100 + 98 * Math.cos(a), y2: 100 + 98 * Math.sin(a) };
};

/** Cifra de cumplimiento dentro de un anillo que se dibuja hasta el valor. Marca los umbrales 75 y 90 %. */
export function BigCompliance({ value, label }: { value: number | null; label: string }) {
  const tone = toneOf(value);
  const arc = useRef<SVGPathElement>(null);
  const last = useRef(0);
  useGSAP(
    () => {
      const v = value ?? 0;
      const to = { drawSVG: `0% ${v}%` };
      if (prefersReduced()) gsap.set(arc.current, to);
      else gsap.fromTo(arc.current, { drawSVG: `0% ${last.current}%` }, { ...to, duration: DUR.data * 1.3, ease: EASE.out });
      last.current = v;
    },
    { dependencies: [value] },
  );
  return (
    <div role="img" aria-label={`${label}: ${fmtPct(value)}`} className="flex flex-col items-center">
      <p className="label self-start">{label}</p>
      <div className="relative mt-2 w-60 max-w-full">
        <svg viewBox="0 0 200 200" className="block w-full" aria-hidden>
          <path d={RING} fill="none" stroke="var(--line)" strokeWidth="14" />
          <path ref={arc} d={RING} fill="none" stroke={tone} strokeWidth="14" strokeLinecap={value ? 'round' : 'butt'} style={{ strokeDasharray: '0 9999' }} />
          {[75, 90].map((m) => {
            const t = tick(m);
            return <line key={m} {...t} stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" opacity="0.55" />;
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <p className="num flex items-baseline leading-none" style={{ color: tone, fontSize: '4.25rem' }}>
            {value == null ? '—' : <CountUp value={value} />}
            <span className="text-3xl">%</span>
          </p>
        </div>
      </div>
      <p className="mt-1 font-mono text-[10px] text-muted">Marcas: 75 % y 90 %</p>
    </div>
  );
}

/* ---------- Indicador: cifra + rótulo ---------- */
export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="px-3 py-3">
      <p className="num text-5xl leading-none" style={{ color: tone }}>
        {typeof value === 'number' ? <CountUp value={value} /> : value}
      </p>
      <p className="label mt-1.5">{label}</p>
    </div>
  );
}

/* ---------- Encabezado de pantalla ---------- */
export function Header({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  const h1 = useRef<HTMLHeadingElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useSplitTitle(h1, [title]);
  // Subrayado de marca: crece desde la izquierda después del título.
  useGSAP(
    () => {
      if (!prefersReduced()) gsap.from(bar.current, { scaleX: 0, transformOrigin: 'left center', duration: DUR.data, delay: 0.15 });
    },
    { dependencies: [title] },
  );
  return (
    <header className="px-4 pb-4 pt-6">
      <div className="flex items-end justify-between gap-3">
        <h1 ref={h1} className="display text-[2.75rem]">
          {title}
        </h1>
        {right}
      </div>
      {sub && <p className="mt-2 text-sm text-muted">{sub}</p>}
      <div className="relative mt-4 h-px bg-line" aria-hidden>
        <div ref={bar} className="absolute -top-px left-0 h-[3px] w-14 rounded-full bg-hi" />
      </div>
    </header>
  );
}

/* ---------- Avisos (toast) ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ id: number; text: string } | null>(null);
  const t = useRef<number | undefined>(undefined);
  const box = useRef<HTMLDivElement>(null);
  const check = useRef<SVGPathElement>(null);
  const live = useRef<HTMLDivElement>(null);

  // Entra subiendo y el ✓ se traza (DrawSVG); al vencer, sale bajando y recién ahí se desmonta.
  const { contextSafe } = useGSAP(
    () => {
      if (!msg || !box.current) return;
      if (prefersReduced()) return void gsap.set(check.current, { drawSVG: '100%' });
      gsap
        .timeline()
        .from(box.current, { y: 12, autoAlpha: 0, duration: DUR.tap })
        .fromTo(check.current, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.35, ease: EASE.out }, 0.08);
    },
    { dependencies: [msg?.id], scope: live },
  );
  const hide = contextSafe(() => {
    if (!box.current || prefersReduced()) return setMsg(null);
    gsap.to(box.current, { y: 12, autoAlpha: 0, duration: DUR.tap, ease: EASE.in, onComplete: () => setMsg(null) });
  });

  // `show` debe ser estable: es el valor del contexto y lo usan todas las vistas.
  const hideRef = useRef(hide);
  hideRef.current = hide;
  const show = useCallback((text: string) => {
    window.clearTimeout(t.current);
    setMsg({ id: Date.now(), text });
    t.current = window.setTimeout(() => hideRef.current(), 2600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div ref={live} aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-28 z-[70] flex justify-center px-4">
        {msg && (
          <div ref={box} key={msg.id} className="flex items-center gap-2.5 rounded-2xl bg-ink py-2.5 pl-2.5 pr-4 text-sm font-medium text-bg" style={{ boxShadow: 'var(--shadow)' }}>
            <span aria-hidden className="grid size-6 place-items-center rounded-full bg-hi">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="var(--on-hi)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path ref={check} d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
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
  const backdrop = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  // onClose suele ser una función nueva en cada render: se guarda en un ref para no reiniciar
  // el efecto de foco (lo que movería el foco al primer campo mientras se escribe).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const dismissRef = useRef<() => void>(() => closeRef.current());

  // Entrada: la hoja sube y el fondo se oscurece. Arrastre: se puede bajar desde el asa (Draggable);
  // si baja más de un cuarto de su alto se cierra, si no, vuelve a su lugar.
  const { contextSafe } = useGSAP(() => {
    const sheet = ref.current!;
    if (!prefersReduced()) {
      gsap.timeline()
        .from(backdrop.current, { autoAlpha: 0, duration: DUR.tap, ease: 'none' })
        // fromTo en px: Draggable también escribe "y", y con el doble montaje de StrictMode un
        // .from() partía del "y" que dejó la primera pasada, así que la hoja quedaba bajo la pantalla.
        .fromTo(sheet, { y: () => sheet.offsetHeight }, { y: 0, duration: DUR.enter }, 0);
    } else gsap.set(sheet, { y: 0 });
    const [drag] = Draggable.create(sheet, {
      type: 'y',
      trigger: handle.current,
      bounds: { minY: 0, maxY: window.innerHeight },
      onDrag() {
        gsap.set(backdrop.current, { opacity: 1 - Math.min(0.8, this.y / sheet.offsetHeight) });
      },
      onDragEnd() {
        if (this.y > sheet.offsetHeight * 0.25) dismissRef.current();
        else {
          gsap.to(sheet, { y: 0, duration: DUR.enter });
          gsap.to(backdrop.current, { opacity: 1, duration: DUR.tap });
        }
      },
    });
    return () => drag.kill();
  });
  // Cerrar con Escape, tocando fuera o arrastrando: baja antes de desmontarse.
  const dismiss = contextSafe(() => {
    if (prefersReduced()) return closeRef.current();
    gsap.timeline({ defaults: { ease: EASE.in, duration: DUR.tap }, onComplete: () => closeRef.current() })
      .to(ref.current, { y: () => ref.current?.offsetHeight ?? 0 })
      .to(backdrop.current, { autoAlpha: 0 }, 0);
  });
  dismissRef.current = dismiss;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    const focusables = () => el.querySelectorAll<HTMLElement>('button,[href],input,textarea,select,[tabindex]:not([tabindex="-1"])');
    (el.querySelector('textarea,input') as HTMLElement | null ?? focusables()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissRef.current();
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
  }, []);

  return (
    <>
      <div ref={backdrop} className="sheet-backdrop" onClick={() => dismiss()} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="sheet">
        <div ref={handle} className="sheet-handle" aria-hidden title="Arrastra hacia abajo para cerrar" />
        <h2 className="display mb-4 text-[1.75rem]">{title}</h2>
        {children}
      </div>
    </>
  );
}
