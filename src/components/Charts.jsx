/* ------------------------------------------------------------------ *
 * AutoLoc — graphiques SVG légers (aucune librairie externe)
 * ------------------------------------------------------------------ */

import { useState } from 'react'
import { dhRound, nf } from '../lib/utils.js'

/* ------------------------ Barres mensuelles ----------------------- */

export function RevenueBars({ data, height = 168 }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...data.map((d) => d.revenue))
  const barW = 100 / Math.max(1, data.length)

  return (
    <div className="relative">
      <div className="flex items-end gap-2" style={{ height }}>
        {data.map((d, i) => {
          const h = (d.revenue / max) * 100
          const active = hover === i
          const isCurrentMonth = i === data.length - 1
          return (
            <div
              key={d.key}
              className="flex-1 flex flex-col justify-end items-center gap-2 group"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <span
                className={`text-[10.5px] font-semibold tnum transition-opacity ${
                  active ? 'text-[var(--color-text-primary)] opacity-100' : 'text-[var(--color-text-muted)] opacity-0 group-hover:opacity-100'
                }`}
              >
                {dhRound(d.revenue)}
              </span>
              <div
                className="w-full rounded-t-[5px] transition-all duration-300 relative overflow-hidden"
                style={{
                  height: `${Math.max(3, h)}%`,
                  background:
                    isCurrentMonth
                      ? 'var(--color-primary-500)'
                      : active
                        ? 'var(--color-primary-600)'
                        : 'var(--color-border-medium)',
                }}
              >
                <span className="absolute inset-x-0 top-0 h-px bg-white/25" />
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex gap-2 mt-2 pt-2 border-t border-[var(--color-border-light)]">
        {data.map((d, i) => (
          <div key={d.key} className="flex-1 text-center">
            <div className={`text-[11px] font-medium capitalize ${hover === i ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]'}`}>
              {d.label}
            </div>
            <div className="text-[10px] text-[var(--color-text-muted)] tnum">{d.count}</div>
          </div>
        ))}
      </div>
      <span className="sr-only" style={{ width: `${barW}%` }}>
        {nf(data.length)} mois
      </span>
    </div>
  )
}

/* ----------------------------- Donut ------------------------------ */

export function Donut({ segments, size = 132, thickness = 15, centerLabel, centerValue }) {
  const total = segments.reduce((t, s) => t + s.value, 0)
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  let offset = 0

  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-bg-subtle)" strokeWidth={thickness} />
          {total > 0 &&
            segments.map((s, i) => {
              const len = (s.value / total) * c
              const el = (
                <circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              )
              offset += len
              return el
            })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="font-display text-xl font-bold text-[var(--color-text-primary)] leading-none tnum">{centerValue}</div>
            <div className="text-[10.5px] text-[var(--color-text-muted)] mt-1 uppercase tracking-wider">{centerLabel}</div>
          </div>
        </div>
      </div>

      <ul className="flex-1 min-w-0 space-y-1.5">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-[12.5px]">
            <span className="size-2 rounded-full shrink-0" style={{ background: s.color }} />
            <span className="text-[var(--color-text-secondary)] truncate flex-1">{s.label}</span>
            <span className="font-semibold text-[var(--color-text-primary)] tnum">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* --------------------------- Sparkline ---------------------------- */

export function Sparkline({ values, width = 88, height = 28, tone = 'var(--color-success-500)' }) {
  if (!values.length) return null
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const step = width / Math.max(1, values.length - 1)
  const pts = values.map((v, i) => [i * step, height - ((v - min) / span) * (height - 4) - 2])
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const area = `${d} L${width},${height} L0,${height} Z`

  return (
    <svg width={width} height={height} className="overflow-visible">
      <path d={area} fill={tone} opacity="0.12" />
      <path d={d} fill="none" stroke={tone} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts.at(-1)[0]} cy={pts.at(-1)[1]} r="2.5" fill={tone} />
    </svg>
  )
}

/* --------------------------- Jauge ronde -------------------------- */

export function Gauge({ value, size = 108, label, sublabel, tone = 'var(--color-primary-500)' }) {
  const r = size / 2 - 9
  const c = Math.PI * r // demi-cercle
  const v = Math.max(0, Math.min(1, value || 0))

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size / 2 + 12} viewBox={`0 0 ${size} ${size / 2 + 12}`}>
        <path
          d={`M 9 ${size / 2} A ${r} ${r} 0 0 1 ${size - 9} ${size / 2}`}
          fill="none"
          stroke="var(--color-bg-subtle)"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d={`M 9 ${size / 2} A ${r} ${r} 0 0 1 ${size - 9} ${size / 2}`}
          fill="none"
          stroke={tone}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${c * v} ${c}`}
          className="transition-all duration-700"
        />
        <text
          x={size / 2}
          y={size / 2 - 6}
          textAnchor="middle"
          className="font-display"
          style={{ fontSize: 21, fontWeight: 700, fill: 'var(--color-text-primary)' }}
        >
          {Math.round(v * 100)}%
        </text>
      </svg>
      <div className="text-center -mt-1">
        <div className="text-[12.5px] font-semibold text-[var(--color-text-primary)]">{label}</div>
        {sublabel && <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5">{sublabel}</div>}
      </div>
    </div>
  )
}