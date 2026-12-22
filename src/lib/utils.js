/* ------------------------------------------------------------------ *
 * AutoLoc — helpers de formatage & utilitaires de dates
 * Formatage français (fr-FR / fr-MA) : devise € ou DH, dates JJ/MM/AAAA.
 * ------------------------------------------------------------------ */

let seq = 0
export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

/* ---------------------------- Nombres ----------------------------- */

const nfCurrency = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const nfCurrencyRound = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const nfMadCurrency = new Intl.NumberFormat('fr-MA', {
  style: 'currency',
  currency: 'MAD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const nfMadCurrencyRound = new Intl.NumberFormat('fr-MA', {
  style: 'currency',
  currency: 'MAD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

/** 1234.5 -> "1 234,50 €" */
export const eur = (n) => nfCurrency.format(Number.isFinite(+n) ? +n : 0)

/** 1234.5 -> "1 235 €" (pour les KPI, où les centimes sont du bruit) */
export const eurRound = (n) => nfCurrencyRound.format(Number.isFinite(+n) ? +n : 0)

/** 1234.5 -> "1 234,50 DH" (dirham marocain) */
export const dh = (n) =>
  nfMadCurrency.format(Number.isFinite(+n) ? +n : 0)

/** 1234.5 -> "1 235 DH" (pour les KPI) */
export const dhRound = (n) => nfMadCurrencyRound.format(Number.isFinite(+n) ? +n : 0)

/** 12345 -> "12 345" */
export const nf = (n) => new Intl.NumberFormat('fr-FR').format(Number.isFinite(+n) ? +n : 0)

/** 0.834 -> "83 %" */
export const pct = (n, digits = 0) =>
  `${new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format((Number.isFinite(+n) ? +n : 0) * 100)} %`

export const clamp = (n, min, max) => Math.min(Math.max(n, min), max)

/* ----------------------------- Dates ------------------------------ */

/** Date -> "AAAA-MM-JJ" (clé locale, sans décalage UTC) */
export const toISO = (d) => {
  const x = d instanceof Date ? d : new Date(d)
  if (Number.isNaN(x.getTime())) return ''
  const m = `${x.getMonth() + 1}`.padStart(2, '0')
  const day = `${x.getDate()}`.padStart(2, '0')
  return `${x.getFullYear()}-${m}-${day}`
}

/** "AAAA-MM-JJ" -> Date locale à minuit (pas d'interprétation UTC) */
export const fromISO = (s) => {
  if (!s) return null
  const [y, m, d] = String(s).split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

export const todayISO = () => toISO(new Date())

export const addDays = (iso, n) => {
  const d = fromISO(iso) ?? new Date()
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export const addMonths = (iso, n) => {
  const d = fromISO(iso) ?? new Date()
  d.setMonth(d.getMonth() + n)
  return toISO(d)
}

/** Nombre de jours entiers entre deux dates ISO (b - a) */
export const daysBetween = (a, b) => {
  const da = fromISO(a)
  const db = fromISO(b)
  if (!da || !db) return 0
  return Math.round((db - da) / 86400000)
}

/** Durée de location facturée : au minimum 1 jour */
export const rentalDays = (start, end) => Math.max(1, daysBetween(start, end))

/** "2026-12-21" -> "21 déc. 2026" */
export const dateFR = (iso, opts = { day: '2-digit', month: 'short', year: 'numeric' }) => {
  const d = fromISO(iso)
  if (!d) return '—'
  return new Intl.DateTimeFormat('fr-FR', opts).format(d)
}

/** "2026-12-21" -> "lun. 21 déc." */
export const dateShort = (iso) =>
  dateFR(iso, { weekday: 'short', day: '2-digit', month: 'short' })

/** "2026-12-21" -> "21/12/2026" */
export const dateNum = (iso) => dateFR(iso, { day: '2-digit', month: '2-digit', year: 'numeric' })

/** "2026-12" -> "décembre 2026" */
export const monthLabel = (key) => {
  const d = fromISO(`${key}-01`)
  if (!d) return '—'
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(d)
}

export const monthKey = (iso) => (iso || '').slice(0, 7)

export const isSameMonth = (iso, ref = todayISO()) => monthKey(iso) === monthKey(ref)

export const isPast = (iso) => !!iso && iso < todayISO()
export const isFuture = (iso) => !!iso && iso > todayISO()

/** "il y a 3 jours" / "dans 5 jours" / "aujourd'hui" */
export const relativeDays = (iso) => {
  const n = daysBetween(todayISO(), iso)
  if (n === 0) return "aujourd'hui"
  if (n === 1) return 'demain'
  if (n === -1) return 'hier'
  if (n > 0) return `dans ${n} jours`
  return `il y a ${Math.abs(n)} jours`
}

/** Deux intervalles [start,end) se chevauchent-ils ? */
export const rangesOverlap = (aStart, aEnd, bStart, bEnd) =>
  aStart < bEnd && bStart < aEnd

/** Liste des jours couverts par un intervalle (bornes incluses) */
export const eachDay = (start, end) => {
  const out = []
  let cur = start
  let guard = 0
  while (cur <= end && guard++ < 800) {
    out.push(cur)
    cur = addDays(cur, 1)
  }
  return out
}

/* --------------------------- Divers ------------------------------- */

export const initials = (first = '', last = '') =>
  `${(first[0] ?? '').toUpperCase()}${(last[0] ?? '').toUpperCase()}` || '?'

export const titleCase = (s = '') =>
  s
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())

export const deburr = (s = '') =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export const matches = (haystack, needle) => deburr(String(haystack ?? '')).includes(deburr(needle))

export const sortBy = (arr, key, dir = 'asc') =>
  [...arr].sort((a, b) => {
    const av = typeof key === 'function' ? key(a) : a[key]
    const bv = typeof key === 'function' ? key(b) : b[key]
    if (av == null) return 1
    if (bv == null) return -1
    const r = typeof av === 'string' ? av.localeCompare(bv, 'fr') : av - bv
    return dir === 'asc' ? r : -r
  })

export const groupBy = (arr, key) =>
  arr.reduce((acc, item) => {
    const k = typeof key === 'function' ? key(item) : item[key]
    ;(acc[k] ||= []).push(item)
    return acc
  }, {})

export const sum = (arr, key) =>
  arr.reduce((t, i) => t + (Number(typeof key === 'function' ? key(i) : i[key]) || 0), 0)

export const downloadFile = (filename, content, mime = 'text/csv;charset=utf-8') => {
  const blob = new Blob(['\uFEFF' + content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const toCSV = (rows, columns) => {
  const esc = (v) => {
    const s = v == null ? '' : String(v)
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const head = columns.map((c) => esc(c.label)).join(';')
  const body = rows.map((r) => columns.map((c) => esc(c.value(r))).join(';')).join('\n')
  return `${head}\n${body}`
}
