/* ------------------------------------------------------------------ *
 * AutoLoc — Parc de véhicules
 * ------------------------------------------------------------------ */

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  Car,
  Check,
  Download,
  Fuel,
  Gauge,
  Grid2x2,
  List,
  Pencil,
  Plus,
  Settings2,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  InfoNote,
  Input,
  Modal,
  ProgressBar,
  SearchInput,
  SegmentedControl,
  Select,
  StatusBadge,
  Table,
  Td,
  Th,
  Tr,
  Textarea,
} from '../components/ui.jsx'
import { useApp, useLookups } from '../store/AppStore.jsx'
import {
  FUELS,
  MAINTENANCE_TYPES,
  RESERVATION_STATUS,
  TRANSMISSIONS,
  VEHICLE_CATEGORIES,
  VEHICLE_STATUS,
  effectiveVehicleStatus,
  isRevenue,
  revenueOf,
  revenuePerDay,
  standardDeposit,
  vehicleAlerts,
} from '../lib/domain.js'
import { dateFR, downloadFile, dh, dhRound, nf, rentalDays, toCSV, todayISO } from '../lib/utils.js'

export default function Vehicles({ focusId, onClearFocus }) {
  const { data, actions } = useApp()
  const { clientName } = useLookups()

  const [q, setQ] = useState('')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState('all')
  const [view, setView] = useState('grid')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [detailId, setDetailId] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  const today = todayISO()

  useEffect(() => {
    if (focusId) {
      setDetailId(focusId)
      onClearFocus?.()
    }
  }, [focusId, onClearFocus])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return data.vehicles
      .map((v) => ({
        v,
        status: effectiveVehicleStatus(v, data.reservations),
        alerts: vehicleAlerts(v),
      }))
      .filter(({ v, status: st }) => {
        if (category !== 'all' && v.category !== category) return false
        if (status !== 'all' && st !== status) return false
        if (needle && !`${v.plate} ${v.brand} ${v.model} ${v.category}`.toLowerCase().includes(needle)) return false
        return true
      })
      .sort((a, b) => a.v.plate.localeCompare(b.v.plate))
  }, [data.vehicles, data.reservations, q, category, status])

  const fleetStats = useMemo(() => {
    const revenue = revenueOf(data.reservations)
    const totalDays = data.reservations
      .filter(isRevenue)
      .reduce((t, r) => t + rentalDays(r.startDate, r.endDate), 0)
    return {
      count: data.vehicles.length,
      value: data.vehicles.reduce((t, v) => t + (v.purchasePrice ?? 0), 0),
      revenue,
      avgDaily: totalDays ? revenue / totalDays : 0,
      alerts: data.vehicles.reduce((t, v) => t + vehicleAlerts(v).length, 0),
    }
  }, [data])

  const exportCSV = () =>
    downloadFile(
      `autoloc-flotte-${today}.csv`,
      toCSV(rows, [
        { label: 'Immatriculation', value: ({ v }) => v.plate },
        { label: 'Marque', value: ({ v }) => v.brand },
        { label: 'Modèle', value: ({ v }) => v.model },
        { label: 'Catégorie', value: ({ v }) => VEHICLE_CATEGORIES.find((c) => c.id === v.category)?.label ?? v.category },
        { label: 'Année', value: ({ v }) => v.year },
        { label: 'Énergie', value: ({ v }) => v.fuel },
        { label: 'Boîte', value: ({ v }) => v.transmission },
        { label: 'Km', value: ({ v }) => v.mileage },
        { label: 'Tarif / jour', value: ({ v }) => v.dailyRate },
        { label: 'Statut', value: ({ status }) => VEHICLE_STATUS[status]?.label },
        { label: 'Contrôle technique', value: ({ v }) => v.technicalControlExpiry },
        { label: 'Assurance', value: ({ v }) => v.insuranceExpiry },
      ]),
    )

  const detail = detailId ? data.vehicles.find((v) => v.id === detailId) : null

  return (
    <div className="space-y-5 max-w-[1600px]">
      {/* ============================ Bandeau ============================ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Car} label="Véhicules en parc" value={nf(fleetStats.count)} sub={`${dhRound(fleetStats.value)} d'actifs`} tone="ink" />
        <StatCard icon={TrendingUp} label="Revenu locatif cumulé" value={dhRound(fleetStats.revenue)} sub={`${dhRound(fleetStats.avgDaily)} / jour moyen`} tone="jade" />
        <StatCard icon={ShieldCheck} label="Alertes conformité" value={nf(fleetStats.alerts)} sub="CT, assurance, révision" tone={fleetStats.alerts ? 'amber' : 'jade'} />
        <StatCard
          icon={Wrench}
          label="Immobilisés"
          value={nf(data.vehicles.filter((v) => ['entretien', 'hors_service'].includes(v.status)).length)}
          sub="Atelier ou hors service"
          tone="signal"
        />
      </div>

      {/* ============================ Filtres ============================ */}
      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
          <SearchInput value={q} onChange={setQ} placeholder="Immatriculation, marque, modèle…" className="w-full sm:w-72" />
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto min-w-40">
            <option value="all">Toutes catégories</option>
            {VEHICLE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto min-w-40">
            <option value="all">Tous les statuts</option>
            {Object.entries(VEHICLE_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>

          <div className="ml-auto flex items-center gap-2">
            <SegmentedControl
              value={view}
              onChange={setView}
              options={[
                { value: 'grid', label: <Grid2x2 className="size-3.5" /> },
                { value: 'table', label: <List className="size-3.5" /> },
              ]}
            />
            <Button variant="outline" icon={Download} onClick={exportCSV}>
              Export
            </Button>
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              Ajouter un véhicule
            </Button>
          </div>
        </div>
      </Card>

      {/* ============================== Vue ============================== */}
      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={Car} title="Aucun véhicule" message="Aucun véhicule ne correspond aux filtres sélectionnés." />
        </Card>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
          {rows.map(({ v, status: st, alerts }) => (
            <VehicleCard
              key={v.id}
              v={v}
              status={st}
              alerts={alerts}
              reservations={data.reservations}
              onOpen={() => setDetailId(v.id)}
              onEdit={() => {
                setEditing(v)
                setFormOpen(true)
              }}
              onToggleShop={() =>
                actions.updateVehicle(v.id, {
                  status: ['entretien', 'hors_service'].includes(v.status) ? 'disponible' : 'entretien',
                })
              }
            />
          ))}
        </div>
      ) : (
        <Card padded={false} className="overflow-hidden">
          <Table>
            <thead>
              <tr>
                <Th>Immatriculation</Th>
                <Th>Véhicule</Th>
                <Th>Catégorie</Th>
                <Th align="center">Km</Th>
                <Th align="right">Tarif / j</Th>
                <Th align="center">Occupation</Th>
                <Th>Conformité</Th>
                <Th>Statut</Th>
                <Th align="right" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ v, status: st, alerts }) => (
                <Tr key={v.id} onClick={() => setDetailId(v.id)}>
                  <Td>
                    <span className="font-mono text-[11.5px] font-semibold text-ink-800 bg-primary-100 px-1.5 py-0.5 rounded border border-line">
                      {v.plate}
                    </span>
                  </Td>
                  <Td>
                    <div className="text-[13px] text-ink-800 font-medium">
                      {v.brand} {v.model}
                    </div>
                    <div className="text-[11.5px] text-ink-400">
                      {v.year} · {v.fuel} · {v.transmission}
                    </div>
                  </Td>
                  <Td className="text-[12.5px] text-ink-600">
                    {VEHICLE_CATEGORIES.find((c) => c.id === v.category)?.label ?? v.category}
                  </Td>
                  <Td align="center" className="tnum text-ink-600">{nf(v.mileage)}</Td>
                  <Td align="right" className="tnum font-semibold text-ink-900">{dh(v.dailyRate)}</Td>
                  <Td align="center" className="w-28">
                    <ProgressBar value={occupancyOf(v.id, data.reservations)} showLabel tone="signal" />
                  </Td>
                  <Td>
                    {alerts.length === 0 ? (
                      <Badge tone="jade" size="sm" dot>À jour</Badge>
                    ) : (
                      <Badge tone={alerts.some((a) => a.level === 'critique') ? 'rose' : 'amber'} size="sm">
                        <AlertTriangle className="size-3" /> {alerts.length}
                      </Badge>
                    )}
                  </Td>
                  <Td>
                    <StatusBadge status={st} table={VEHICLE_STATUS} size="sm" />
                  </Td>
                  <Td align="right">
                    <div className="flex justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <IconButton
                        size="sm"
                        icon={Pencil}
                        label="Modifier"
                        onClick={() => {
                          setEditing(v)
                          setFormOpen(true)
                        }}
                      />
                      <IconButton size="sm" icon={Trash2} label="Supprimer" onClick={() => setToDelete(v)} />
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {/* ============================ Modales ============================ */}
      <VehicleForm open={formOpen} onClose={() => setFormOpen(false)} vehicle={editing} />

      {detail && <VehicleDetail vehicle={detail} onClose={() => setDetailId(null)} onEdit={() => { setEditing(detail); setFormOpen(true); setDetailId(null) }} />}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => actions.deleteVehicle(toDelete.id)}
        title="Retirer le véhicule du parc"
        message={`Le véhicule ${toDelete?.plate} (${toDelete?.brand} ${toDelete?.model}) sera supprimé du parc ainsi que ses interventions d'entretien. L'historique de location est conservé.`}
        confirmLabel="Retirer du parc"
      />
    </div>
  )
}

/* ============================== Helpers ============================== */

export function occupancyOf(vehicleId, reservations, windowDays = 180) {
  const from = new Date()
  from.setDate(from.getDate() - windowDays)
  const iso = `${from.getFullYear()}-${`${from.getMonth() + 1}`.padStart(2, '0')}-${`${from.getDate()}`.padStart(2, '0')}`
  const today = todayISO()
  const booked = reservations.filter(
    (r) => r.vehicleId === vehicleId && isRevenue(r) && r.endDate >= iso && r.startDate <= today,
  )
  const used = booked.reduce((t, r) => {
    const a = r.startDate < iso ? iso : r.startDate
    const b = r.endDate > today ? today : r.endDate
    return t + Math.max(0, rentalDays(a, b))
  }, 0)
  return Math.min(1, used / windowDays)
}

function StatCard({ icon: Icon, label, value, sub, tone }) {
  const tones = {
    signal: { bg: 'bg-signal-50', text: 'text-signal-600', iconBg: 'bg-signal-500' },
    jade: { bg: 'bg-jade-50', text: 'text-jade-600', iconBg: 'bg-jade-500' },
    amber: { bg: 'bg-amber-50', text: 'text-amber-600', iconBg: 'bg-amber-500' },
    ink: { bg: 'bg-primary-100', text: 'text-ink-600', iconBg: 'bg-ink-500' },
  }
  const t = tones[tone] ?? tones.ink
  return (
    <Card className="flex items-start gap-3.5">
      <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${t.iconBg} text-white`}>
        <Icon className="size-4.5" />
      </span>
      <div className="min-w-0">
        <div className="text-[11.5px] font-medium uppercase tracking-wider text-ink-400">{label}</div>
        <div className="font-display text-xl font-bold text-ink-900 tnum mt-0.5">{value}</div>
        <div className="text-[11.5px] text-ink-400 truncate">{sub}</div>
      </div>
    </Card>
  )
}

function VehicleCard({ v, status, alerts, reservations, onOpen, onEdit, onToggleShop }) {
  const occ = occupancyOf(v.id, reservations)
  const rev = revenueOf(reservations.filter((r) => r.vehicleId === v.id))
  const inShop = ['entretien', 'hors_service'].includes(v.status)

  return (
    <Card padded={false} className="overflow-hidden group hover:shadow-[var(--shadow-pop)] transition-shadow">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="font-mono text-[11.5px] font-semibold text-ink-800 bg-primary-100 px-1.5 py-0.5 rounded border border-line">
              {v.plate}
            </span>
            <h3 className="mt-2 text-[15px] font-semibold text-ink-900 truncate">
              {v.brand} {v.model}
            </h3>
            <p className="text-[12px] text-ink-400 mt-0.5">
              {VEHICLE_CATEGORIES.find((c) => c.id === v.category)?.label} · {v.year}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="font-display text-lg font-bold text-ink-900 tnum">{dh(v.dailyRate)}</div>
            <div className="text-[10.5px] text-ink-400">/ jour</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 mt-3 flex-wrap">
          <StatusBadge status={status} table={VEHICLE_STATUS} size="sm" />
          {alerts.length > 0 && (
            <Badge tone={alerts.some((a) => a.level === 'critique') ? 'rose' : 'amber'} size="sm">
              <AlertTriangle className="size-3" />
              {alerts.length} alerte{alerts.length > 1 ? 's' : ''}
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 mt-4 pt-3.5 border-t border-line text-[11.5px]">
          <div>
            <div className="flex items-center gap-1 text-ink-400">
              <Gauge className="size-3" /> Km
            </div>
            <div className="font-semibold text-ink-800 tnum mt-0.5">{nf(v.mileage)}</div>
          </div>
          <div>
            <div className="flex items-center gap-1 text-ink-400">
              <Fuel className="size-3" /> Énergie
            </div>
            <div className="font-semibold text-ink-800 mt-0.5 truncate">{v.fuel}</div>
          </div>
          <div>
            <div className="flex items-center gap-1 text-ink-400">
              <Users className="size-3" /> Places
            </div>
            <div className="font-semibold text-ink-800 tnum mt-0.5">{v.seats}</div>
          </div>
        </div>

        <div className="mt-3.5">
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="text-ink-400">Taux d'occupation (6 mois)</span>
            <span className="font-semibold text-ink-600 tnum">{Math.round(occ * 100)} %</span>
          </div>
          <ProgressBar value={occ} tone={occ > 0.6 ? 'jade' : occ > 0.3 ? 'signal' : 'amber'} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-primary-50/70 border-t border-line">
        <span className="text-[11.5px] text-ink-500">
          <span className="font-semibold text-ink-800 tnum">{dhRound(rev)}</span> générés
        </span>
        <div className="flex items-center gap-1">
          <IconButton size="sm" icon={Settings2} label={inShop ? "Remettre en service" : "Envoyer à l'atelier"} onClick={onToggleShop} />
          <IconButton size="sm" icon={Pencil} label="Modifier" onClick={onEdit} />
          <Button size="sm" variant="outline" onClick={onOpen}>
            Fiche
          </Button>
        </div>
      </div>
    </Card>
  )
}

/* ========================== Fiche véhicule ========================== */

function VehicleDetail({ vehicle: v, onClose, onEdit }) {
  const { data } = useApp()
  const { clientName } = useLookups()

  const status = effectiveVehicleStatus(v, data.reservations)
  const alerts = vehicleAlerts(v)
  const today = todayISO()

  const history = data.reservations
    .filter((r) => r.vehicleId === v.id)
    .sort((a, b) => b.startDate.localeCompare(a.startDate))

  const upcoming = history.filter((r) => r.endDate >= today && ['confirmee', 'en_cours'].includes(r.status)).reverse()
  const past = history.filter((r) => r.endDate < today)
  const revenue = revenueOf(history)
  const maintenance = data.maintenance
    .filter((m) => m.vehicleId === v.id)
    .sort((a, b) => (b.date ?? b.dueDate ?? '').localeCompare(a.date ?? a.dueDate ?? ''))

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={Car}
      title={`${v.brand} ${v.model}`}
      subtitle={`${v.plate} · ${v.year} · ${v.fuel} · ${v.transmission}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Fermer
          </Button>
          <Button variant="primary" icon={Pencil} onClick={onEdit}>
            Modifier la fiche
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={status} table={VEHICLE_STATUS} />
          <Badge tone="ink">{VEHICLE_CATEGORIES.find((c) => c.id === v.category)?.label ?? v.category}</Badge>
          <Badge tone="ink">{v.seats} places</Badge>
          <Badge tone="ink">{v.kmIncluded} km/jour inclus</Badge>
          <Badge tone="ink">Caution {dh(standardDeposit(v))}</Badge>
        </div>

        {alerts.length > 0 && (
          <div className="space-y-2">
            {alerts.map((a, i) => (
              <InfoNote key={i} tone={a.level === 'critique' ? 'rose' : 'amber'} icon={AlertTriangle}>
                <strong>{a.label}</strong> —{' '}
                {a.days == null
                  ? a.detail
                  : a.days < 0
                    ? `expiré depuis ${Math.abs(a.days)} jours (${dateFR(a.date)})`
                    : `échéance dans ${a.days} jours (${dateFR(a.date)})`}
              </InfoNote>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <KPI label="Revenu généré" value={dhRound(revenue)} sub="HT cumulé" />
          <KPI label="Rendement" value={`${dhRound(revenuePerDay(v, data.reservations))}/j`} sub={`Tarif ${dh(v.dailyRate)}`} />
          <KPI label="Locations" value={nf(past.length)} sub={`${upcoming.length} à venir`} />
          <KPI label="Compteur" value={`${nf(v.mileage)} km`} sub={`Révision à ${nf(v.nextServiceKm)} km`} />
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <SpecCard icon={ShieldCheck} title="Conformité">
            <SpecRow label="Contrôle technique" value={dateFR(v.technicalControlExpiry)} tone={v.technicalControlExpiry < today ? 'rose' : undefined} />
            <SpecRow label="Assurance" value={dateFR(v.insuranceExpiry)} tone={v.insuranceExpiry < today ? 'rose' : undefined} />
          </SpecCard>
          <SpecCard icon={TrendingUp} title="Exploitation">
            <SpecRow label="Tarif journalier" value={dh(v.dailyRate)} />
            <SpecRow label="Km inclus / jour" value={`${v.kmIncluded} km`} />
            <SpecRow label="Km supplémentaire" value={`${dh(v.extraKmRate)} / km`} />
          </SpecCard>
          <SpecCard icon={CalendarClock} title="Acquisition">
            <SpecRow label="Mise en circulation" value={dateFR(v.purchaseDate)} />
            <SpecRow label="Prix d'achat" value={dh(v.purchasePrice)} />
            <SpecRow label="Agence de rattachement" value={data.branches.find((b) => b.id === v.branchId)?.name ?? '—'} />
          </SpecCard>
        </div>

        <div className="rounded-xl border border-line overflow-hidden">
          <div className="px-4 py-2.5 bg-primary-50 border-b border-line flex items-center justify-between">
            <h4 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600">Prochaines locations</h4>
            <Badge tone="ink" size="sm">{upcoming.length}</Badge>
          </div>
          {upcoming.length === 0 ? (
            <p className="px-4 py-6 text-center text-[12.5px] text-ink-400">Aucune location planifiée.</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {upcoming.slice(0, 6).map((r) => (
                <li key={r.id} className="px-4 py-2.5 flex items-center gap-3 text-[13px]">
                  <span className="font-mono text-[11px] text-ink-500 shrink-0">{r.ref}</span>
                  <span className="text-ink-700 truncate flex-1">{clientName(r.clientId)}</span>
                  <span className="text-ink-500 tnum shrink-0">
                    {dateFR(r.startDate, { day: '2-digit', month: '2-digit' })} → {dateFR(r.endDate, { day: '2-digit', month: '2-digit' })}
                  </span>
                  <StatusBadge status={r.status} table={RESERVATION_STATUS} size="sm" dot={false} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-line overflow-hidden">
          <div className="px-4 py-2.5 bg-primary-50 border-b border-line">
            <h4 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600">Historique entretien</h4>
          </div>
          {maintenance.length === 0 ? (
            <p className="px-4 py-6 text-center text-[12.5px] text-ink-400">Aucune intervention enregistrée.</p>
          ) : (
            <ul className="divide-y divide-line-soft max-h-64 overflow-y-auto scroll-thin">
              {maintenance.map((m) => (
                <li key={m.id} className="px-4 py-2.5 flex items-center gap-3 text-[13px]">
                  <span className="text-ink-400 shrink-0 tnum w-20">{dateFR(m.date ?? m.dueDate, { day: '2-digit', month: '2-digit', year: '2-digit' })}</span>
                  <Badge tone={MAINTENANCE_TYPES[m.type]?.tone ?? 'ink'} size="sm">
                    {MAINTENANCE_TYPES[m.type]?.label ?? m.type}
                  </Badge>
                  <span className="text-ink-700 truncate flex-1">{m.label}</span>
                  <span className="text-ink-500 tnum shrink-0">{dhRound(m.cost)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  )
}

function KPI({ label, value, sub }) {
  return (
    <div className="rounded-xl border border-line p-3.5">
      <div className="text-[11px] font-medium uppercase tracking-wider text-ink-400">{label}</div>
      <div className="font-display text-lg font-bold text-ink-900 tnum mt-0.5">{value}</div>
      <div className="text-[11.5px] text-ink-400 truncate">{sub}</div>
    </div>
  )
}

function SpecCard({ icon: Icon, title, children }) {
  return (
    <div className="rounded-xl border border-line p-3.5">
      <div className="flex items-center gap-2 mb-2.5">
        <Icon className="size-3.5 text-ink-400" />
        <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-500">{title}</span>
      </div>
      <div className="space-y-1.5">{children}</div>
    </div>
  )
}

function SpecRow({ label, value, tone }) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
      <span className="text-ink-400">{label}</span>
      <span className={`font-medium tnum ${tone === 'rose' ? 'text-rose-600' : 'text-ink-800'}`}>{value}</span>
    </div>
  )
}

/* ======================== Formulaire véhicule ======================== */

const emptyVehicle = () => ({
  plate: '',
  brand: '',
  model: '',
  category: 'citadine',
  year: new Date().getFullYear(),
  fuel: 'Essence',
  transmission: 'Manuelle',
  seats: 5,
  dailyRate: 45,
  kmIncluded: 250,
  extraKmRate: 0.28,
  mileage: 0,
  status: 'disponible',
  branchId: 'centre',
  color: '',
  technicalControlExpiry: '',
  insuranceExpiry: '',
  nextServiceKm: 10000,
  purchaseDate: '',
  purchasePrice: 0,
  notes: '',
})

function VehicleForm({ open, onClose, vehicle }) {
  const { data, actions } = useApp()
  const [form, setForm] = useState(emptyVehicle)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm(vehicle ? { ...emptyVehicle(), ...vehicle } : emptyVehicle())
  }, [open, vehicle])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  const submit = () => {
    const e = {}
    if (!form.plate.trim()) e.plate = 'Immatriculation requise'
    else if (
      data.vehicles.some(
        (v) => v.plate.toLowerCase() === form.plate.trim().toLowerCase() && v.id !== vehicle?.id,
      )
    )
      e.plate = 'Cette immatriculation existe déjà'
    if (!form.brand.trim()) e.brand = 'Marque requise'
    if (!form.model.trim()) e.model = 'Modèle requis'
    if (!(form.dailyRate > 0)) e.dailyRate = 'Tarif journalier invalide'
    setErrors(e)
    if (Object.keys(e).length) return

    const payload = {
      ...form,
      plate: form.plate.trim().toUpperCase(),
      year: Number(form.year),
      seats: Number(form.seats),
      dailyRate: Number(form.dailyRate),
      kmIncluded: Number(form.kmIncluded),
      extraKmRate: Number(form.extraKmRate),
      mileage: Number(form.mileage),
      nextServiceKm: Number(form.nextServiceKm),
      purchasePrice: Number(form.purchasePrice),
    }

    if (vehicle) actions.updateVehicle(vehicle.id, payload)
    else actions.addVehicle(payload)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={Car}
      title={vehicle ? `Modifier ${vehicle.plate}` : 'Ajouter un véhicule'}
      subtitle="Identification, tarification et obligations réglementaires"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" icon={Check} onClick={submit}>
            {vehicle ? 'Enregistrer' : 'Ajouter au parc'}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <section>
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600 mb-3">Identification</h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Immatriculation" required error={errors.plate}>
              <Input
                value={form.plate}
                onChange={(e) => set({ plate: e.target.value.toUpperCase() })}
                placeholder="AB-123-CD"
                className={`font-mono ${errors.plate ? 'border-rose-400' : ''}`}
              />
            </Field>
            <Field label="Marque" required error={errors.brand}>
              <Input value={form.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Renault" />
            </Field>
            <Field label="Modèle" required error={errors.model}>
              <Input value={form.model} onChange={(e) => set({ model: e.target.value })} placeholder="Clio V" />
            </Field>
            <Field label="Catégorie">
              <Select value={form.category} onChange={(e) => set({ category: e.target.value })}>
                {VEHICLE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Année">
              <Input type="number" value={form.year} onChange={(e) => set({ year: e.target.value })} />
            </Field>
            <Field label="Couleur">
              <Input value={form.color} onChange={(e) => set({ color: e.target.value })} placeholder="Gris ardoise" />
            </Field>
            <Field label="Énergie">
              <Select value={form.fuel} onChange={(e) => set({ fuel: e.target.value })}>
                {FUELS.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </Select>
            </Field>
            <Field label="Boîte de vitesses">
              <Select value={form.transmission} onChange={(e) => set({ transmission: e.target.value })}>
                {TRANSMISSIONS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </Field>
            <Field label="Places">
              <Input type="number" value={form.seats} onChange={(e) => set({ seats: e.target.value })} />
            </Field>
          </div>
        </section>

        <section>
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600 mb-3">Tarification</h3>
          <div className="grid sm:grid-cols-4 gap-3">
            <Field label="Tarif / jour (DH)" required error={errors.dailyRate}>
              <Input type="number" value={form.dailyRate} onChange={(e) => set({ dailyRate: e.target.value })} />
            </Field>
            <Field label="Km inclus / jour">
              <Input type="number" value={form.kmIncluded} onChange={(e) => set({ kmIncluded: e.target.value })} />
            </Field>
            <Field label="Km supp. (DH)">
              <Input type="number" step="0.01" value={form.extraKmRate} onChange={(e) => set({ extraKmRate: e.target.value })} />
            </Field>
            <Field label="Caution" hint="Calculée automatiquement">
              <Input value={`${dh(standardDeposit(form))}`} disabled />
            </Field>
          </div>
        </section>

        <section>
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600 mb-3">Exploitation & conformité</h3>
          <div className="grid sm:grid-cols-4 gap-3">
            <Field label="Compteur (km)">
              <Input type="number" value={form.mileage} onChange={(e) => set({ mileage: e.target.value })} />
            </Field>
            <Field label="Prochaine révision (km)">
              <Input type="number" value={form.nextServiceKm} onChange={(e) => set({ nextServiceKm: e.target.value })} />
            </Field>
            <Field label="Échéance contrôle technique">
              <Input type="date" value={form.technicalControlExpiry} onChange={(e) => set({ technicalControlExpiry: e.target.value })} />
            </Field>
            <Field label="Échéance assurance">
              <Input type="date" value={form.insuranceExpiry} onChange={(e) => set({ insuranceExpiry: e.target.value })} />
            </Field>
            <Field label="Statut flotte" hint="Bloque la location si atelier / hors service">
              <Select value={form.status} onChange={(e) => set({ status: e.target.value })}>
                {Object.entries(VEHICLE_STATUS).map(([k, val]) => (
                  <option key={k} value={k}>
                    {val.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Agence de rattachement">
              <Select value={form.branchId} onChange={(e) => set({ branchId: e.target.value })}>
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date d'acquisition">
              <Input type="date" value={form.purchaseDate} onChange={(e) => set({ purchaseDate: e.target.value })} />
            </Field>
            <Field label="Prix d'achat (DH)">
              <Input type="number" value={form.purchasePrice} onChange={(e) => set({ purchasePrice: e.target.value })} />
            </Field>
          </div>
          <Field className="mt-3" label="Notes">
            <Textarea rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Observations, équipements embarqués…" />
          </Field>
        </section>
      </div>
    </Modal>
  )
}