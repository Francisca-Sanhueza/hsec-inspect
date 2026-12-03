import { fmtPct, sevColor, toneOf } from './ui';
import type { Severity } from '../lib/types';

/** Tendencia semanal en columnas (no línea suave): una barra por semana, valor encima, umbrales 75 y 90. */
export function TrendChart({ data }: { data: { label: string; compliance: number | null }[] }) {
  const W = 320;
  const H = 160;
  const pad = { l: 4, r: 24, t: 18, b: 24 };
  const n = Math.max(1, data.length);
  const slot = (W - pad.l - pad.r) / n;
  const bw = Math.min(30, slot * 0.62);
  const y = (v: number) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Cumplimiento por semana: ${data.map((d) => `${d.label} ${fmtPct(d.compliance)}`).join(', ')}`}>
      {[75, 90].map((g) => (
        <g key={g}>
          <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} stroke="var(--muted)" strokeDasharray="2 3" strokeWidth="1" />
          <text x={W - pad.r + 3} y={y(g) + 3} fontSize="8.5" fill="var(--muted)" className="font-mono">
            {g}
          </text>
        </g>
      ))}
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--rule)" strokeWidth="1.5" />
      {data.map((d, i) => {
        const cx = pad.l + slot * i + slot / 2;
        const v = d.compliance;
        return (
          <g key={d.label}>
            {v != null && (
              <>
                <rect data-bar-y x={cx - bw / 2} y={y(v)} width={bw} height={H - pad.b - y(v)} fill={toneOf(v)} />
                <text x={cx} y={y(v) - 4} textAnchor="middle" fontSize="11" fill="var(--ink)" className="font-mono" fontWeight="500">
                  {v.toFixed(0)}
                </text>
              </>
            )}
            <text x={cx} y={H - 8} textAnchor="middle" fontSize="9" fill="var(--muted)" className="font-mono">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Hallazgos por severidad: tabla con barra proporcional (abiertos sólidos, cerrados rayados). */
export function SeverityBar({ rows }: { rows: { severity: Severity; label: string; open: number; total: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Hallazgos por severidad: abiertos y total</caption>
      <tbody>
        {rows.map((r) => (
          <tr key={r.severity} className="border-t border-line">
            <th scope="row" className="w-20 py-2.5 pr-2 text-left font-semibold">
              {r.label}
            </th>
            <td className="py-2.5">
              <div data-bar-x className="flex h-4" aria-hidden>
                <div style={{ width: `${(r.open / max) * 100}%`, background: sevColor(r.severity) }} />
                <div
                  style={{
                    width: `${((r.total - r.open) / max) * 100}%`,
                    background: `repeating-linear-gradient(135deg, ${sevColor(r.severity)} 0 2px, transparent 2px 5px)`,
                    opacity: 0.55,
                  }}
                />
              </div>
            </td>
            <td className="w-16 py-2.5 pl-2 text-right font-mono text-muted">
              {r.open}/{r.total}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Barras horizontales rectas con etiqueta y valor a la derecha. */
export function HBars({ rows }: { rows: { label: string; value: number; max: number; color: string; right?: string }[] }) {
  return (
    <ul>
      {rows.map((r) => (
        <li key={r.label} className="row py-2.5">
          <div className="mb-1.5 flex justify-between gap-3 text-sm">
            <span>{r.label}</span>
            <span className="font-mono font-medium">{r.right ?? r.value}</span>
          </div>
          <div className="h-2.5 bg-line" role="presentation">
            <div data-bar-x className="h-full" style={{ width: `${r.max ? (r.value / r.max) * 100 : 0}%`, background: r.color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
