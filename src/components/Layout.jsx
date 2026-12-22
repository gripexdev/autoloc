/* ------------------------------------------------------------------ *
 * AutoLoc — coquille applicative : barre latérale, en-tête, palette
 * ------------------------------------------------------------------ */

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bell,
  CalendarRange,
  Car,
  Command,
  LayoutDashboard,
  Menu,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  TicketCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { useApp, useLookups } from '../store/AppStore.jsx'
import { vehicleAlerts } from '../lib/domain.js'
import { dateFR } from '../lib/utils.js'

export const NAV = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard, group: 'Pilotage' },
  { id: 'reservations', label: 'Réservations', icon: TicketCheck, group: 'Exploitation' },
  { id: 'planning', label: 'Planning flotte', icon: CalendarRange, group: 'Exploitation' },
  { id: 'vehicles', label: 'Véhicules', icon: Car, group: 'Parc' },
  { id: 'maintenance', label: 'Entretien & conformité', icon: Wrench, group: 'Parc' },
  { id: 'clients', label: 'Clients', icon: Users, group: 'Commercial' },
  { id: 'invoices', label: 'Facturation', icon: Receipt, group: 'Commercial' },
  { id: 'settings', label: 'Paramètres', icon: Settings, group: 'Système' },
]

const PAGE_META = {
  dashboard: { title: 'Tableau de bord', subtitle: "Vue d'ensemble de l'activité" },
  reservations: { title: 'Réservations', subtitle: 'Contrats, devis et locations en cours' },
  planning: { title: 'Planning flotte', subtitle: 'Occupation véhicule par véhicule' },
  vehicles: { title: 'Véhicules', subtitle: 'Parc, tarifs et disponibilité' },
  maintenance: { title: 'Entretien & conformité', subtitle: 'Contrôles techniques, assurances, atelier' },
  clients: { title: 'Clients', subtitle: 'Fiches, historique et encours' },
  invoices: { title: 'Facturation', subtitle: 'Factures, règlements et relances' },
  settings: { title: 'Paramètres', subtitle: 'Agence, tarification et données' },
}

/* ============================ Sidebar ============================= */

function Sidebar({ page, onNavigate, open, onClose }) {
  const groups = useMemo(() => {
    const g = {}
    NAV.forEach((n) => {
      ;(g[n.group] ||= []).push(n)
    })
    return g
  }, [])

  return (
    <>
      {open && <div className="fixed inset-0 z-45 bg-black/40 lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-[260px] shrink-0 flex flex-col
          bg-[var(--color-sidebar-bg)] text-[var(--color-text-inverse)] border-r border-[var(--color-sidebar-border)]
          transition-transform duration-200 ease-out lg:translate-x-0 lg:static lg:z-auto
          ${open ? 'translate-x-0' : '-translate-x-full'}
        `}
        role="navigation"
        aria-label="Navigation principale"
      >
        {/* Marque */}
        <div className="flex items-center gap-3 px-4 h-16 border-b border-[var(--color-sidebar-border)]">
          <span className="grid size-9 place-items-center rounded-lg bg-[var(--color-primary-500)] shadow-[0_2px_8px_rgba(49,94,222,.4)]">
            <Car className="size-5 text-white" strokeWidth={2.2} />
          </span>
          <div className="leading-none">
            <div className="font-display text-base font-bold text-[var(--color-text-inverse)] tracking-tight">AutoLoc</div>
            <div className="text-[10.5px] text-[var(--color-text-inverse-muted)] mt-0.5 tracking-wide uppercase">CRM LOCATION</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le menu"
            className="ml-auto lg:hidden grid size-8 place-items-center rounded-md text-[var(--color-text-inverse-muted)] hover:text-[var(--color-text-inverse)] hover:bg-[var(--color-sidebar-hover)] transition-colors"
          >
            <X className="size-4.5" strokeWidth={2.2} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto scroll-sidebar px-3 py-4">
          {Object.entries(groups).map(([group, items]) => (
            <div key={group} className="mb-6 last:mb-0">
              <div className="px-2 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--color-text-inverse-muted)]">
                {group}
              </div>
              <ul className="space-y-1" role="list">
                {items.map((item) => {
                  const active = page === item.id
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(item.id)
                          onClose?.()
                        }}
                        className={`
                          group relative w-full flex items-center gap-3 rounded-lg px-3 py-2.5
                          text-sm font-medium transition-colors text-left
                          ${active
                            ? 'bg-[var(--color-sidebar-active)] text-[var(--color-text-inverse)]'
                            : 'text-[var(--color-text-inverse-muted)] hover:bg-[var(--color-sidebar-hover)] hover:text-[var(--color-text-inverse)]'
                          }
                        `}
                        aria-current={active ? 'page' : undefined}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-0.5 rounded-r-full bg-[var(--color-primary-500)]" aria-hidden="true" />
                        )}
                        <item.icon className={`size-4.5 shrink-0 ${active ? 'text-[var(--color-primary-400)]' : 'text-[var(--color-text-inverse-muted)] group-hover:text-[var(--color-text-inverse)]'}`} aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <AgencyFooter />
      </aside>
    </>
  )
}

function AgencyFooter() {
  const { data } = useApp()
  return (
    <div className="border-t border-[var(--color-sidebar-border)] p-3">
      <div className="rounded-xl bg-[var(--color-sidebar-surface)] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-[var(--color-success-400)]" aria-hidden="true" />
          <span className="text-[11.5px] font-medium text-[var(--color-text-inverse)]">Synchronisé</span>
        </div>
        <p className="mt-1 text-[10.5px] text-[var(--color-text-inverse-muted)] leading-snug">
          {data.agency.city} · {data.vehicles.length} véhicules · {data.clients.length} clients
        </p>
      </div>
    </div>
  )
}

/* ============================= Topbar ============================= */

function Topbar({ page, onNavigate, onOpenMenu, onOpenPalette, onQuickAction, alerts }) {
  const meta = PAGE_META[page] ?? { title: '', subtitle: '' }
  const [bellOpen, setBellOpen] = useState(false)
  const bellRef = useRef(null)

  useEffect(() => {
    if (!bellOpen) return
    const onDown = (e) => {
      if (!bellRef.current?.contains(e.target)) setBellOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [bellOpen])

  return (
    <header className="sticky top-0 z-30 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-light)] no-print">
      <div className="flex items-center gap-3 px-4 sm:px-6 h-15">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Ouvrir le menu"
          className="lg:hidden grid size-9 place-items-center rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] transition-colors"
        >
          <Menu className="size-5" strokeWidth={2} />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[17px] font-bold text-[var(--color-text-primary)] leading-tight truncate">{meta.title}</h1>
          <p className="text-[12px] text-[var(--color-text-muted)] truncate hidden sm:block">{meta.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden md:flex items-center gap-2 h-9 pl-3 pr-3 rounded-lg border border-[var(--color-border-light)] bg-[var(--color-bg-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-border-medium)] hover:text-[var(--color-text-secondary)] transition-colors w-56"
        >
          <Search className="size-4" strokeWidth={2} />
          <span className="text-[13px] flex-1 text-left">Rechercher…</span>
          <kbd className="flex items-center gap-0.5 rounded-md border border-[var(--color-border-light)] bg-[var(--color-bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-text-muted)]">
            <Command className="size-3" strokeWidth={2} />K
          </kbd>
        </button>

        {/* Cloche d'alertes */}
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => setBellOpen((v) => !v)}
            aria-label={`Alertes${alerts.length > 0 ? `, ${alerts.length} non lues` : ''}`}
            className="relative grid size-9 place-items-center rounded-lg border border-[var(--color-border-light)] bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-medium)] hover:bg-[var(--color-bg-subtle)] transition-colors"
          >
            <Bell className="size-4.5" strokeWidth={2} />
            {alerts.length > 0 && (
              <span className="absolute -top-1 -right-1 grid min-w-4.5 h-4.5 px-1 place-items-center rounded-full bg-[var(--color-primary-500)] text-[10px] font-bold text-white ring-2 ring-[var(--color-bg-surface)] tnum" aria-live="polite">
                {alerts.length > 9 ? '9+' : alerts.length}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-[var(--color-border-light)] bg-[var(--color-bg-surface)] shadow-[var(--shadow-pop)] anim-pop overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--color-border-light)] flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[var(--color-text-primary)]">Alertes parc</span>
                <span className={`badge badge-dot ${alerts.length ? 'badge-primary' : 'badge-success'} badge-sm`}>
                  {alerts.length}
                </span>
              </div>
              <div className="max-h-80 overflow-y-auto scroll-thin">
                {alerts.length === 0 && (
                  <p className="px-4 py-6 text-[13px] text-[var(--color-text-muted)] text-center">Aucune alerte en cours 🎉</p>
                )}
                {alerts.slice(0, 12).map((a, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      onNavigate('maintenance')
                      setBellOpen(false)
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-[var(--color-bg-subtle)] border-b border-[var(--color-border-light)] last:border-0 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-[var(--color-text-primary)] truncate">{a.vehicle.plate}</span>
                      <span className={`badge badge-dot badge-sm ${a.level === 'critique' ? 'badge-danger' : a.level === 'urgent' ? 'badge-primary' : 'badge-warning'}`}>
                        {a.level}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--color-text-muted)] mt-0.5 truncate">
                      {a.label} · {a.days == null ? a.detail : a.days < 0 ? `expiré depuis ${-a.days} j` : `dans ${a.days} j`}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onQuickAction}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[var(--color-primary-500)] text-white text-[13px] font-semibold hover:bg-[var(--color-primary-600)] active:bg-[var(--color-primary-700)] transition-colors shadow-[0_1px_3px_rgba(49,94,222,.35)]"
        >
          <Plus className="size-4" strokeWidth={2.6} />
          <span className="hidden sm:inline">Réservation</span>
        </button>
      </div>
    </header>
  )
}

/* ======================= Palette de recherche ===================== */

function CommandPalette({ open, onClose, onNavigate, onSelect }) {
  const { data } = useApp()
  const { clientName } = useLookups()
  const [q, setQ] = useState('')
  const [cursor, setCursor] = useState(0)
  const inputRef = useRef(null)

  useEffect(() => {
    if (open) {
      setQ('')
      setCursor(0)
      setTimeout(() => inputRef.current?.focus(), 40)
    }
  }, [open])

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const out = []

    NAV.forEach((n) => {
      if (!needle || n.label.toLowerCase().includes(needle))
        out.push({ kind: 'Page', icon: n.icon, label: n.label, hint: n.group, run: () => onNavigate(n.id) })
    })

    if (needle) {
      data.reservations
        .filter((r) => r.ref.toLowerCase().includes(needle) || clientName(r.clientId).toLowerCase().includes(needle))
        .slice(0, 5)
        .forEach((r) =>
          out.push({
            kind: 'Réservation',
            icon: TicketCheck,
            label: `${r.ref} — ${clientName(r.clientId)}`,
            hint: `${dateFR(r.startDate)} → ${dateFR(r.endDate)}`,
            run: () => onSelect('reservation', r.id),
          }),
        )

      data.vehicles
        .filter((v) =>
          `${v.plate} ${v.brand} ${v.model}`.toLowerCase().includes(needle),
        )
        .slice(0, 5)
        .forEach((v) =>
          out.push({
            kind: 'Véhicule',
            icon: Car,
            label: `${v.plate} — ${v.brand} ${v.model}`,
            hint: `${v.dailyRate} DH/jour`,
            run: () => onSelect('vehicle', v.id),
          }),
        )

      data.clients
        .filter((c) =>
          `${c.firstName} ${c.lastName} ${c.company} ${c.email}`.toLowerCase().includes(needle),
        )
        .slice(0, 5)
        .forEach((c) =>
          out.push({
            kind: 'Client',
            icon: Users,
            label: c.type === 'entreprise' ? c.company : `${c.firstName} ${c.lastName}`,
            hint: c.email,
            run: () => onSelect('client', c.id),
          }),
        )
    }

    return out.slice(0, 12)
  }, [q, data, clientName, onNavigate, onSelect])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setCursor((c) => Math.min(c + 1, results.length - 1))
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setCursor((c) => Math.max(c - 1, 0))
      }
      if (e.key === 'Enter' && results[cursor]) {
        results[cursor].run()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, results, cursor, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-60 flex items-start justify-center p-4 pt-[12vh]">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm anim-fade" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-xl rounded-2xl bg-[var(--color-bg-surface)] shadow-[var(--shadow-pop)] anim-pop overflow-hidden border border-[var(--color-border-light)]">
        <div className="flex items-center gap-2.5 px-4 border-b border-[var(--color-border-light)]">
          <Search className="size-4.5 text-[var(--color-text-muted)]" strokeWidth={2} />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setCursor(0)
            }}
            placeholder="Rechercher un client, un véhicule, une réservation…"
            className="flex-1 h-13 bg-transparent text-sm outline-none placeholder:text-[var(--color-text-muted)] font-sans"
          />
          <kbd className="rounded-md border border-[var(--color-border-light)] bg-[var(--color-bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-text-muted)]">
            ESC
          </kbd>
        </div>
        <div className="max-h-96 overflow-y-auto scroll-thin py-1.5">
          {results.length === 0 && (
            <p className="px-4 py-8 text-center text-[13px] text-[var(--color-text-muted)]">Aucun résultat pour « {q} »</p>
          )}
          {results.map((r, i) => (
            <button
              key={i}
              type="button"
              onMouseEnter={() => setCursor(i)}
              onClick={() => {
                r.run()
                onClose()
              }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${i === cursor ? 'bg-[var(--color-bg-subtle)]' : ''}`}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--color-primary-50)] text-[var(--color-primary-600)]">
                <r.icon className="size-3.5" strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-medium text-[var(--color-text-primary)] truncate">{r.label}</span>
                <span className="block text-[11.5px] text-[var(--color-text-muted)] truncate">{r.hint}</span>
              </span>
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">{r.kind}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ============================= Layout ============================= */

export default function Layout({ page, onNavigate, onSelect, onQuickAction, children }) {
  const { data } = useApp()
  const [menuOpen, setMenuOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const alerts = useMemo(() => {
    return data.vehicles
      .flatMap((v) => vehicleAlerts(v).map((a) => ({ ...a, vehicle: v })))
      .sort((a, b) => {
        const rank = { critique: 0, urgent: 1, attention: 2 }
        return (rank[a.level] ?? 3) - (rank[b.level] ?? 3) || (a.days ?? 999) - (b.days ?? 999)
      })
  }, [data.vehicles])

  return (
    <div className="crm-layout bg-[var(--color-bg-primary)]">
      <Sidebar page={page} onNavigate={onNavigate} open={menuOpen} onClose={() => setMenuOpen(false)} />
      {window.innerWidth < 1024 && menuOpen && (
        <div className="crm-sidebar-overlay open" onClick={() => setMenuOpen(false)} aria-hidden="true" />
      )}

      <div className="crm-workspace flex flex-col">
        <Topbar
          page={page}
          onNavigate={onNavigate}
          onOpenMenu={() => setMenuOpen(true)}
          onOpenPalette={() => setPaletteOpen(true)}
          onQuickAction={onQuickAction}
          alerts={alerts}
        />
        <main className="flex-1 min-w-0 px-4 sm:px-6 py-5">{children}</main>
        <footer className="px-6 py-4 text-[11.5px] text-[var(--color-text-muted)] flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border-light)] no-print">
          <span>
            AutoLoc CRM · {data.agency.legalName} · SIRET {data.agency.siret}
          </span>
          <span className="flex items-center gap-1.5">
            <RotateCcw className="size-3" strokeWidth={2} />
            Données stockées localement dans ce navigateur
          </span>
        </footer>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={onNavigate}
        onSelect={onSelect}
      />
    </div>
  )
}

export { PAGE_META }