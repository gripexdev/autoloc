/* ------------------------------------------------------------------ *
 * AutoLoc — primitives d'interface (New Luxury Design System)
 * ------------------------------------------------------------------ */

import { useEffect, useId, useRef, useState } from 'react'
import { AlertTriangle, Check, ChevronDown, Info, Search, X } from 'lucide-react'

/* ----------------------------- Tons ------------------------------- */

export const TONES = {
  signal: { soft: 'bg-signal-50 text-signal-700 ring-signal-100', dot: 'bg-signal-500', solid: 'bg-signal-500 text-white' },
  jade: { soft: 'bg-jade-50 text-jade-700 ring-jade-100', dot: 'bg-jade-500', solid: 'bg-jade-500 text-white' },
  amber: { soft: 'bg-amber-50 text-amber-700 ring-amber-100', dot: 'bg-amber-500', solid: 'bg-amber-500 text-white' },
  rose: { soft: 'bg-rose-50 text-rose-700 ring-rose-100', dot: 'bg-rose-500', solid: 'bg-rose-500 text-white' },
  violet: { soft: 'bg-violet-50 text-violet-700 ring-violet-100', dot: 'bg-violet-500', solid: 'bg-violet-500 text-white' },
  ink: { soft: 'bg-ink-100 text-ink-700 ring-ink-200', dot: 'bg-ink-400', solid: 'bg-ink-800 text-white' },
}

const cx = (...c) => c.filter(Boolean).join(' ')

/* ---------------------------- Badge ------------------------------- */

export function Badge({ tone = 'ink', dot = false, children, className = '', size = 'md' }) {
  const t = TONES[tone] ?? TONES.ink
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset whitespace-nowrap',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        t.soft,
        className,
      )}
    >
      {dot && <span className={cx('size-1.5 rounded-full', t.dot)} />}
      {children}
    </span>
  )
}

/** Badge piloté par une table de statuts `{ label, tone }` */
export function StatusBadge({ status, table, size = 'md', dot = true }) {
  const entry = table?.[status] ?? { label: status ?? '—', tone: 'ink' }
  return (
    <Badge tone={entry.tone} dot={dot} size={size}>
      {entry.label}
    </Badge>
  )
}

/* --------------------------- Boutons ------------------------------ */

const BTN_VARIANTS = {
  primary:
    'bg-ink-950 text-white hover:bg-signal-500 active:bg-signal-600 border border-ink-950 shadow-sm',
  accent:
    'bg-signal-500 text-white hover:bg-signal-600 active:bg-signal-700 border border-signal-500 shadow-[0_1px_2px_rgba(244,85,30,.3)]',
  outline: 'bg-white text-ink-800 border border-line hover:bg-primary-50 hover:border-signal-200',
  ghost: 'bg-transparent text-ink-600 hover:bg-primary-100 hover:text-ink-900 border border-transparent',
  danger: 'bg-white text-rose-600 border border-rose-100 hover:bg-rose-50 hover:border-rose-400',
  subtle: 'bg-primary-100 text-ink-700 border border-line hover:bg-primary-200',
}

const BTN_SIZES = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-9.5 px-3.5 text-sm gap-2 rounded-[10px]',
  lg: 'h-11 px-5 text-sm gap-2 rounded-xl',
}

export function Button({
  variant = 'outline',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  children,
  className = '',
  type = 'button',
  ...rest
}) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex items-center justify-center font-medium transition-all duration-100 select-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-500',
        'disabled:opacity-45 disabled:pointer-events-none',
        BTN_SIZES[size],
        BTN_VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} strokeWidth={2} />}
      {children}
      {IconRight && <IconRight className={size === 'sm' ? 'size-3.5' : 'size-4'} strokeWidth={2} />}
    </button>
  )
}

export function IconButton({ icon: Icon, label, className = '', variant = 'ghost', size = 'md', ...rest }) {
  const dim = size === 'sm' ? 'size-7' : 'size-9'
  const iconSize = size === 'sm' ? 'size-3.5' : 'size-4'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex items-center justify-center rounded-lg transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-500',
        'disabled:opacity-40 disabled:pointer-events-none',
        dim,
        BTN_VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      <Icon className={iconSize} strokeWidth={2} />
    </button>
  )
}

/* ---------------------------- Cartes ------------------------------ */

export function Card({ className = '', children, padded = true, ...rest }) {
  return (
    <div
      className={cx(
        'bg-white border border-line rounded-[var(--radius-card)] shadow-[var(--shadow-card)]',
        padded && 'p-5',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

export function CardHeader({ title, subtitle, action, icon: Icon, className = '' }) {
  return (
    <div className={cx('flex items-start justify-between gap-4', className)}>
      <div className="flex items-start gap-3 min-w-0">
        {Icon && (
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary-100 text-signal-500">
            <Icon className="size-4" />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-ink-900 truncate">{title}</h3>
          {subtitle && <p className="text-[13px] text-ink-500 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

/* --------------------------- Saisie ------------------------------- */

export function Field({ label, hint, error, required, children, className = '', htmlFor }) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-[12.5px] font-medium text-ink-600 flex items-center gap-1">
          {label}
          {required && <span className="text-signal-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-[12px] text-rose-600 flex items-center gap-1">
          <AlertTriangle className="size-3" /> {error}
        </p>
      ) : (
        hint && <p className="text-[12px] text-ink-400">{hint}</p>
      )}
    </div>
  )
}

const inputBase =
  'w-full bg-white border border-line rounded-[10px] px-3 text-sm text-ink-900 placeholder:text-ink-300 ' +
  'transition-shadow focus:outline-none focus:border-signal-500 focus:ring-3 focus:ring-signal-500/20 ' +
  'disabled:bg-primary-100 disabled:text-ink-400'

export function Input({ className = '', ...rest }) {
  return <input className={cx(inputBase, 'h-9.5', className)} {...rest} />
}

export function Textarea({ className = '', rows = 3, ...rest }) {
  return <textarea rows={rows} className={cx(inputBase, 'py-2 leading-relaxed resize-y', className)} {...rest} />
}

export function Select({ className = '', children, ...rest }) {
  return (
    <div className="relative">
      <select
        className={cx(inputBase, 'h-9.5 pr-9 appearance-none cursor-pointer', className)}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-ink-400" />
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Rechercher…', className = '' }) {
  return (
    <div className={cx('relative', className)}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-ink-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cx(inputBase, 'h-9.5 pl-9 pr-8')}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Effacer"
          className="absolute right-2 top-1/2 -translate-y-1/2 grid size-5 place-items-center rounded text-ink-400 hover:bg-primary-100 hover:text-ink-700"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  )
}

export function Checkbox({ checked, onChange, label, hint, className = '', disabled }) {
  return (
    <label
      className={cx(
        'flex items-start gap-2.5 cursor-pointer select-none',
        disabled && 'opacity-50 cursor-not-allowed',
        className,
      )}
    >
      <span
        className={cx(
          'mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-[5px] border transition-colors',
          checked ? 'bg-signal-500 border-signal-500 text-white' : 'bg-white border-ink-300',
        )}
      >
        {checked && <Check className="size-3" strokeWidth={3} />}
      </span>
      <input
        type="checkbox"
        className="sr-only"
        checked={!!checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
      />
      <span className="min-w-0">
        <span className="text-[13.5px] text-ink-800 leading-snug block">{label}</span>
        {hint && <span className="text-[12px] text-ink-400 block mt-0.5">{hint}</span>}
      </span>
    </label>
  )
}

export function Switch({ checked, onChange, label, hint }) {
  const id = useId()
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-[13.5px] font-medium text-ink-800 cursor-pointer">
          {label}
        </label>
        {hint && <p className="text-[12px] text-ink-400 mt-0.5">{hint}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={!!checked}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative h-6 w-10.5 shrink-0 rounded-full transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-500',
          checked ? 'bg-signal-500' : 'bg-ink-200',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform',
            checked ? 'translate-x-5' : 'translate-x-0.5',
          )}
        />
      </button>
    </div>
  )
}

/* ---------------------------- Modale ------------------------------ */

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', icon: Icon }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null

  const widths = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl', xl: 'max-w-6xl' }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-6 overflow-y-auto scroll-thin">
      <div className="fixed inset-0 bg-ink-950/45 backdrop-blur-[2px] anim-fade" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'relative w-full my-auto bg-white rounded-2xl shadow-[var(--shadow-pop)] anim-pop',
          widths[size],
        )}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-line">
          <div className="flex items-start gap-3 min-w-0">
            {Icon && (
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-primary-100 text-signal-500">
                <Icon className="size-4.5" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-ink-900">{title}</h2>
              {subtitle && <p className="text-[13px] text-ink-500 mt-0.5">{subtitle}</p>}
            </div>
          </div>
          <IconButton icon={X} label="Fermer" onClick={onClose} />
        </div>

        <div className="px-6 py-5 max-h-[calc(100vh-16rem)] overflow-y-auto scroll-thin">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-line bg-primary-50/60 rounded-b-2xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

/* --------------------------- Confirmation -------------------------- */

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirmer', tone = 'danger' }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      icon={AlertTriangle}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant={tone === 'danger' ? 'accent' : 'primary'}
            onClick={() => {
              onConfirm?.()
              onClose?.()
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-[13.5px] text-ink-600 leading-relaxed">{message}</p>
    </Modal>
  )
}

/* --------------------------- Tableaux ----------------------------- */

export function Table({ children, className = '' }) {
  return (
    <div className={cx('overflow-x-auto scroll-thin', className)}>
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  )
}

export function Th({ children, className = '', align = 'left', ...rest }) {
  return (
    <th
      className={cx(
        'sticky top-0 z-1 bg-primary-50/95 backdrop-blur-sm text-[11px] font-semibold uppercase tracking-wider text-ink-500',
        'px-3 py-2.5 border-b border-line whitespace-nowrap',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className,
      )}
      {...rest}
    >
      {children}
    </th>
  )
}

export function Td({ children, className = '', align = 'left', ...rest }) {
  return (
    <td
      className={cx(
        'px-3 py-2.5 border-b border-line-soft text-ink-700 align-middle',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className,
      )}
      {...rest}
    >
      {children}
    </td>
  )
}

export function Tr({ children, className = '', onClick, ...rest }) {
  return (
    <tr
      onClick={onClick}
      className={cx(
        'transition-colors',
        onClick && 'cursor-pointer hover:bg-primary-50/80',
        className,
      )}
      {...rest}
    >
      {children}
    </tr>
  )
}

/* ---------------------------- Divers ------------------------------ */

export function EmptyState({ icon: Icon, title, message, action, className = '' }) {
  return (
    <div className={cx('flex flex-col items-center justify-center text-center py-14 px-6', className)}>
      {Icon && (
        <span className="grid size-12 place-items-center rounded-2xl bg-primary-100 text-ink-400 mb-3.5">
          <Icon className="size-5.5" />
        </span>
      )}
      <h3 className="text-[15px] font-semibold text-ink-800">{title}</h3>
      {message && <p className="text-[13px] text-ink-500 mt-1 max-w-sm leading-relaxed">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Avatar({ first = '', last = '', tone = 'ink', size = 'md', square = false }) {
  const dims = { sm: 'size-7 text-[11px]', md: 'size-9 text-xs', lg: 'size-12 text-sm' }
  const t = TONES[tone] ?? TONES.ink
  return (
    <span
      className={cx(
        'grid shrink-0 place-items-center font-semibold ring-1 ring-inset',
        square ? 'rounded-lg' : 'rounded-full',
        dims[size],
        t.soft,
      )}
    >
      {`${(first[0] ?? '').toUpperCase()}${(last[0] ?? '').toUpperCase()}` || '?'}
    </span>
  )
}

export function ProgressBar({ value, tone = 'signal', className = '', showLabel = false }) {
  const t = TONES[tone] ?? TONES.signal
  const v = Math.max(0, Math.min(1, value || 0))
  return (
    <div className={cx('flex items-center gap-2.5', className)}>
      <div className="h-1.5 flex-1 rounded-full bg-primary-100 overflow-hidden">
        <div className={cx('h-full rounded-full transition-all duration-500', t.dot)} style={{ width: `${v * 100}%` }} />
      </div>
      {showLabel && <span className="text-[12px] font-medium text-ink-500 tnum w-9 text-right">{Math.round(v * 100)}%</span>}
    </div>
  )
}

export function Tabs({ tabs, value, onChange, className = '' }) {
  return (
    <div className={cx('flex items-center gap-1 border-b border-line', className)}>
      {tabs.map((t) => {
        const active = t.value === value
        return (
          <button
            key={t.value}
            type="button"
            onClick={() => onChange(t.value)}
            className={cx(
              'relative px-3.5 py-2.5 text-[13.5px] font-medium transition-colors -mb-px',
              active ? 'text-ink-900' : 'text-ink-500 hover:text-ink-800',
            )}
          >
            <span className="flex items-center gap-2">
              {t.icon && <t.icon className="size-4" />}
              {t.label}
              {t.count != null && (
                <span
                  className={cx(
                    'rounded-full px-1.5 py-0.5 text-[11px] font-semibold tnum',
                    active ? 'bg-ink-900 text-white' : 'bg-primary-100 text-ink-500',
                  )}
                >
                  {t.count}
                </span>
              )}
            </span>
            {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-signal-500" />}
          </button>
        )
      })}
    </div>
  )
}

export function SegmentedControl({ options, value, onChange, className = '', size = 'md' }) {
  return (
    <div className={cx('inline-flex items-center gap-0.5 rounded-[10px] bg-primary-100 p-0.5 border border-line', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cx(
              'rounded-lg font-medium transition-all',
              size === 'sm' ? 'px-2.5 h-7 text-[12.5px]' : 'px-3 h-8 text-[13px]',
              active ? 'bg-white text-ink-900 shadow-[0_1px_2px_rgba(16,20,26,.08)]' : 'text-ink-500 hover:text-ink-800',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function InfoNote({ tone = 'ink', icon: Icon = Info, children, className = '' }) {
  const t = TONES[tone] ?? TONES.ink
  return (
    <div className={cx('flex items-start gap-2.5 rounded-xl px-3.5 py-3 ring-1 ring-inset text-[13px] leading-relaxed', t.soft, className)}>
      <Icon className="size-4 shrink-0 mt-0.5" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function KeyValue({ label, children, className = '', align = 'left' }) {
  return (
    <div className={cx('min-w-0', align === 'right' && 'text-right', className)}>
      <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-400">{label}</dt>
      <dd className="mt-1 text-[13.5px] text-ink-800 font-medium break-words">{children ?? '—'}</dd>
    </div>
  )
}

export function Tooltip({ label, children, side = 'top' }) {
  const [show, setShow] = useState(false)
  const ref = useRef(null)
  const pos = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-1.5',
  }[side]
  return (
    <span
      ref={ref}
      className="relative inline-flex"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      {children}
      {show && label && (
        <span
          className={cx(
            'pointer-events-none absolute z-40 whitespace-nowrap rounded-lg bg-ink-900 px-2.5 py-1.5',
            'text-[11.5px] font-medium text-white shadow-lg anim-fade',
            pos,
          )}
        >
          {label}
        </span>
      )}
    </span>
  )
}

/* ---------------------------- Toasts ------------------------------ */

export function ToastStack({ toasts, onDismiss }) {
  const tones = {
    success: { cls: 'border-jade-100 bg-white', icon: Check, ic: 'text-jade-600 bg-jade-50' },
    error: { cls: 'border-rose-100 bg-white', icon: AlertTriangle, ic: 'text-rose-600 bg-rose-50' },
    warn: { cls: 'border-amber-100 bg-white', icon: AlertTriangle, ic: 'text-amber-600 bg-amber-50' },
  }
  return (
    <div className="fixed bottom-5 right-5 z-100 flex flex-col gap-2 w-80 no-print">
      {toasts.map((t) => {
        const cfg = tones[t.tone] ?? tones.success
        const Icon = cfg.icon
        return (
          <div
            key={t.id}
            className={cx('flex items-start gap-3 rounded-xl border px-3.5 py-3 shadow-[var(--shadow-pop)] anim-slide', cfg.cls)}
          >
            <span className={cx('grid size-6 shrink-0 place-items-center rounded-full', cfg.ic)}>
              <Icon className="size-3.5" />
            </span>
            <p className="text-[13px] text-ink-700 leading-snug flex-1">{t.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Fermer"
              className="text-ink-300 hover:text-ink-600 -mr-1"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}