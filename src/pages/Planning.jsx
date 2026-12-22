/* ------------------------------------------------------------------ *
 * AutoLoc — Planning de flotte (frise véhicules × jours)
 * ------------------------------------------------------------------ */

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  Wrench,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  InfoNote,
  SegmentedControl,
  Select,
  TONES,
} from '../components/ui.jsx'
import ReservationForm from '../components/ReservationForm.jsx'
import { useApp, useLookups } from '../store/AppStore.jsx'
import {
  MAINTENANCE_TYPES,
  RESERVATION_STATUS,
  VEHICLE_CATEGORIES,
  effectiveVehicleStatus,
  findConflicts,
} from '../lib/domain.js'
import { addDays, dateFR, dateNum, downloadFile, eachDay, fromISO, nf, todayISO, toCSV } from '../lib/utils.js'

const DAY_W = 36
const ROW_H = 46

export default function Planning({ onOpenReservation }) {
  const { data } = useApp()
  const { clientName, clientById } = useLookups()

  const [anchor, setAnchor] = useState(() => addDays(todayISO(), -2))
  const [span, setSpan] = useState('30')
  const [category, setCategory] = useState('all')
  const [branch, setBranch] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [preset, setPreset] = useState({ vehicleId: '', dates: null })
  const [detail, setDetail] = useState(null)

  const today = todayISO()
  const days = useMemo(() => eachDay(anchor, addDays(anchor, Number(span) - 1)), [anchor, span])

  const vehicles = useMemo(
    () =>
      data.vehicles
        .filter((v) => category === 'all' || v.category === category)
        .filter((v) => branch === 'all' || v.branchId === branch)
        .sort((a, b) => a.plate.localeCompare(b.plate)),
    [data.vehicles, category, branch],
  )

  const conflicts = useMemo(() => findConflicts(data.reservations), [data.reservations])
  const conflictIds = useMemo(
    () => new Set(conflicts.flatMap((c) => [c.a.id, c.b.id])),
    [conflicts],
  )

  const blocksByVehicle = useMemo(() => {
    const map = {}
    vehicles.forEach((v) => {
      const res = data.reservations
        .filter(
          (r) =>
            r.vehicleId === v.id &&
            ['devis', 'confirmee', 'en_cours', 'terminee'].includes(r.status) &&
            r.endDate >= days[0] &&
            r.startDate <= days.at(-1),
        )
        .map((r) => ({ kind: 'reservation', r }))

      const mnt = data.maintenance
        .filter(
          (m) =>
            m.vehicleId === v.id &&
            ['en_cours', 'retard'].includes(m.status) &&
            (m.dueDate ?? m.date) >= days[0] &&
            (m.dueDate ?? m.date) <= days.at(-1),
        )
        .map((m) => ({ kind: 'maintenance', m }))

      map[v.id] = [...res, ...mnt]
    })
    return map
  }, [vehicles, data.reservations, data.maintenance, days])

  const occupancyOf = (vehicleId) => {
    const booked = data.reservations.filter(
      (r) => r.vehicleId === vehicleId && ['confirmee', 'en_cours', 'terminee'].includes(r.status),
    )
    const used = days.filter((d) => booked.some((r) => r.startDate <= d && d < r.endDate)).length
    return used / days.length
  }

  const exportPlanning = () => {
    const rows = []
    vehicles.forEach((v) => {
      data.reservations
        .filter((r) => r.vehicleId === v.id && r.endDate >= days[0] && r.startDate <= days.at(-1))
        .forEach((r) =>
          rows.push({
            plate: v.plate,
            model: `${v.brand} ${v.model}`,
            ref: r.ref,
            client: clientName(r.clientId),
            start: r.startDate,
            end: r.endDate,
            status: RESERVATION_STATUS[r.status]?.label,
          }),
        )
    })
    downloadFile(
      `autoloc-planning-${days[0]}_${days.at(-1)}.csv`,
      toCSV(rows, [
        { label: 'Immatriculation', value: (r) => r.plate },
        { label: 'Véhicule', value: (r) => r.model },
        { label: 'Référence', value: (r) => r.ref },
        { label: 'Client', value: (r) => r.client },
        { label: 'Début', value: (r) => r.start },
        { label: 'Fin', value: (r) => r.end },
        { label: 'Statut', value: (r) => r.status },
      ]),
    )
  }

  const gridWidth = days.length * DAY_W

  return (
    <div className="space-y-4 max-w-[1700px]">
      {/* ============================ Contrôles ============================ */}
      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-2.5 px-4 py-3.5">
          <div className="flex items-center gap-1">
            <Button size="md" variant="outline" icon={ChevronLeft} onClick={() => setAnchor(addDays(anchor, -Number(span) / 2))}>
              <span className="sr-only">Période précédente</span>
            </Button>
            <Button size="md" variant="outline" onClick={() => setAnchor(addDays(todayISO(), -2))}>
              Aujourd'hui
            </Button>
            <Button size="md" variant="outline" icon={ChevronRight} onClick={() => setAnchor(addDays(anchor, Number(span) / 2))}>
              <span className="sr-only">Période suivante</span>
            </Button>
          </div>

          <div className="text-[13px] text-ink-600 font-medium tnum px-1">
            {dateNum(days[0])} → {dateNum(days.at(-1))}
          </div>

          <SegmentedControl
            value={span}
            onChange={setSpan}
            options={[
              { value: '14', label: '14 j' },
              { value: '30', label: '30 j' },
              { value: '60', label: '60 j' },
            ]}
          />

          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto min-w-40">
            <option value="all">Toutes catégories</option>
            {VEHICLE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>

          <Select value={branch} onChange={(e) => setBranch(e.target.value)} className="w-auto min-w-40">
            <option value="all">Toutes les agences</option>
            {data.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>

          <div className="ml-auto flex items-center gap-2">
            {conflicts.length > 0 && (
              <Badge tone="rose" dot>
                {conflicts.length} conflit{conflicts.length > 1 ? 's' : ''}
              </Badge>
            )}
            <Button variant="outline" icon={Download} onClick={exportPlanning}>
              Export
            </Button>
            <Button
              variant="accent"
              icon={CalendarRange}
              onClick={() => {
                setPreset({ vehicleId: '', dates: null })
                setFormOpen(true)
              }}
            >
              Réserver
            </Button>
          </div>
        </div>
      </Card>

      {conflicts.length > 0 && (
        <InfoNote tone="rose" icon={AlertTriangle}>
          <strong>{conflicts.length} chevauchement(s) détecté(s).</strong>{' '}
          {conflicts
            .slice(0, 3)
            .map((c) => `${c.a.ref} ↔ ${c.b.ref}`)
            .join(' · ')}
          {conflicts.length > 3 && ' …'}
        </InfoNote>
      )}

      {/* ============================== Frise ============================== */}
      <Card padded={false} className="overflow-hidden">
        {vehicles.length === 0 ? (
          <EmptyState icon={CalendarRange} title="Aucun véhicule" message="Ajustez les filtres pour afficher la flotte." />
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <div style={{ width: gridWidth + 230, minWidth: '100%' }}>
              {/* En-tête des jours */}
              <div className="flex border-b border-line bg-primary-50/80 sticky top-0 z-10 backdrop-blur-sm">
                <div className="shrink-0 w-[230px] px-4 py-2 border-r border-line flex items-end">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                    Véhicule · {vehicles.length}
                  </span>
                </div>
                <div className="flex">
                  {days.map((d) => {
                    const isToday = d === today
                    const dow = fromISO(d).getDay()
                    const weekend = dow === 0 || dow === 6
                    return (
                      <div
                        key={d}
                        style={{ width: DAY_W }}
                        className={`shrink-0 py-1.5 text-center border-r border-line ${
                          isToday ? 'bg-signal-500 text-white' : weekend ? 'bg-primary-100/70' : ''
                        }`}
                      >
                        <div className={`text-[9.5px] uppercase ${isToday ? 'text-white/80' : 'text-ink-400'}`}>
                          {['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'][dow]}
                        </div>
                        <div className={`text-[12px] font-semibold tnum ${isToday ? 'text-white' : 'text-ink-700'}`}>
                          {Number(d.slice(8, 10))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Lignes véhicules */}
              {vehicles.map((v) => {
                const occ = occupancyOf(v.id)
                const status = effectiveVehicleStatus(v, data.reservations)
                const offFleet = v.status === 'entretien' || v.status === 'hors_service'
                return (
                  <div key={v.id} className="flex border-b border-line last:border-0 hover:bg-primary-50/40 group">
                    {/* Colonne véhicule (sticky) */}
                    <div className="shrink-0 w-[230px] px-4 py-2 border-r border-line bg-white group-hover:bg-primary-50/60 sticky left-0 z-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-ink-800">{v.plate}</span>
                        <span className="text-[10.5px] text-ink-400 tnum">{Math.round(occ * 100)}%</span>
                      </div>
                      <div className="text-[11.5px] text-ink-500 truncate mt-0.5">
                        {v.brand} {v.model}
                      </div>
                      <div className="mt-1 flex items-center gap-1">
                        {offFleet && (
                          <Badge tone={v.status === 'entretien' ? 'amber' : 'rose'} size="sm">
                            {v.status === 'entretien' ? 'Atelier' : 'Hors service'}
                          </Badge>
                        )}
                        {!offFleet && status === 'loue' && <Badge tone="signal" size="sm" dot>En location</Badge>}
                        {!offFleet && status === 'disponible' && <Badge tone="jade" size="sm" dot>Disponible</Badge>}
                        {!offFleet && status === 'reserve' && <Badge tone="violet" size="sm" dot>Réservé</Badge>}
                      </div>
                    </div>

                    {/* Grille de jours */}
                    <div className="relative flex" style={{ height: ROW_H }}>
                      {days.map((d) => {
                        const isToday = d === today
                        const dow = fromISO(d).getDay()
                        const weekend = dow === 0 || dow === 6
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setPreset({ vehicleId: v.id, dates: { startDate: d, endDate: addDays(d, 3) } })
                              setFormOpen(true)
                            }}
                            title={`Réserver ${v.plate} à partir du ${dateFR(d)}`}
                            style={{ width: DAY_W }}
                            className={`shrink-0 border-r border-line transition-colors hover:bg-signal-50 ${
                              isToday ? 'bg-signal-50/70' : weekend ? 'bg-primary-100/40' : ''
                            } ${offFleet ? 'hatch' : ''}`}
                          />
                        )
                      })}

                      {/* Blocs réservations & atelier */}
                      {blocksByVehicle[v.id]?.map((b, i) => {
                        const start = b.kind === 'reservation' ? b.r.startDate : b.m.dueDate ?? b.m.date
                        const end = b.kind === 'reservation' ? b.r.endDate : addDays(start, 1)
                        const from = start < days[0] ? days[0] : start
                        const to = end > days.at(-1) ? days.at(-1) : end
                        const offset = days.indexOf(from)
                        const endIdx = days.indexOf(to)
                        if (offset < 0 || endIdx < 0) return null
                        const width = (Math.max(offset, endIdx) - offset + 1) * DAY_W

                        if (b.kind === 'maintenance') {
                          return (
                            <div
                              key={`m${i}`}
                              className="absolute top-1.5 bottom-1.5 rounded-md bg-amber-100 border border-amber-400 text-amber-700 flex items-center gap-1 px-2 overflow-hidden"
                              style={{ left: offset * DAY_W + 2, width: DAY_W - 4 }}
                              title={`${MAINTENANCE_TYPES[b.m.type]?.label} — ${b.m.label}`}
                            >
                              <Wrench className="size-3 shrink-0" />
                            </div>
                          )
                        }

                        const r = b.r
                        const meta = RESERVATION_STATUS[r.status]
                        const tone = TONES[meta?.tone] ?? TONES.ink
                        const conflict = conflictIds.has(r.id)
                        const isDevis = r.status === 'devis'
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setDetail(r)}
                            title={`${r.ref} · ${clientName(r.clientId)}\n${dateFR(r.startDate)} → ${dateFR(r.endDate)}`}
                            className={`absolute top-1.5 bottom-1.5 rounded-md text-left px-2 overflow-hidden transition-all hover:z-20 hover:shadow-lg hover:-translate-y-px
                              ${isDevis ? 'border border-dashed border-ink-300 bg-ink-100 text-ink-600' : `${tone.solid}`}
                              ${conflict ? 'ring-2 ring-rose-500 ring-offset-1' : ''}`}
                            style={{ left: offset * DAY_W + 2, width: Math.max(width - 4, 20) }}
                          >
                            <div className="text-[10.5px] font-semibold truncate leading-tight">
                              {clientName(r.clientId)}
                            </div>
                            <div className="text-[9.5px] opacity-80 truncate leading-tight">{r.ref}</div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Légende */}
        <div className="flex flex-wrap items-center gap-4 px-4 py-3 border-t border-line bg-primary-50/50">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">Légende</span>
          {Object.entries(RESERVATION_STATUS).map(([k, v]) => (
            <span key={k} className="flex items-center gap-1.5 text-[11.5px] text-ink-600">
              <span className={`size-2.5 rounded-sm ${TONES[v.tone].dot}`} />
              {v.label}
            </span>
          ))}
          <span className="flex items-center gap-1.5 text-[11.5px] text-ink-600">
            <span className="size-2.5 rounded-sm bg-amber-400" /> Atelier
          </span>
          <span className="flex items-center gap-1.5 text-[11.5px] text-ink-600">
            <span className="size-2.5 rounded-sm ring-2 ring-rose-500 bg-white" /> Conflit
          </span>
          <span className="ml-auto text-[11.5px] text-ink-400 flex items-center gap-1.5">
            <Info className="size-3" />
            Cliquez sur une case vide pour réserver, sur un bloc pour ouvrir le contrat
          </span>
        </div>
      </Card>

      <ReservationForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        presetVehicleId={preset.vehicleId}
        presetDates={preset.dates}
      />

      {detail && (
        <QuickReservationCard
          r={detail}
          onClose={() => setDetail(null)}
          onOpen={() => {
            onOpenReservation?.(detail.id)
            setDetail(null)
          }}
        />
      )}
    </div>
  )
}

/* -------------------- Aperçu rapide d'une réservation -------------------- */

function QuickReservationCard({ r, onClose, onOpen }) {
  const { vehicleById, clientById, clientName } = useLookups()
  const v = vehicleById[r.vehicleId]
  const c = clientById[r.clientId]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="fixed inset-0 bg-ink-950/40 backdrop-blur-[2px] anim-fade" />
      <div
        className="relative w-full max-w-sm rounded-2xl bg-white shadow-[var(--shadow-pop)] anim-pop overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-line">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[13px] font-semibold text-ink-900">{r.ref}</span>
            <Badge tone={RESERVATION_STATUS[r.status]?.tone} size="sm" dot>
              {RESERVATION_STATUS[r.status]?.label}
            </Badge>
          </div>
        </div>
        <div className="px-5 py-4 space-y-3 text-[13px]">
          <Row label="Client" value={clientName(r.clientId)} />
          <Row label="Véhicule" value={v ? `${v.brand} ${v.model}` : '—'} sub={v?.plate} />
          <Row label="Période" value={`${dateFR(r.startDate)} → ${dateFR(r.endDate)}`} />
          <Row label="Total TTC" value={`${nf(r.total)} €`} />
          {c?.phone && <Row label="Téléphone" value={c.phone} />}
        </div>
        <div className="px-5 py-3 bg-primary-50/60 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onClose}>
            Fermer
          </Button>
          <Button size="sm" variant="primary" onClick={onOpen}>
            Ouvrir le contrat
          </Button>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value, sub }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-ink-400 shrink-0">{label}</span>
      <span className="text-right min-w-0">
        <span className="font-medium text-ink-800 block truncate">{value}</span>
        {sub && <span className="text-[11.5px] text-ink-400 font-mono">{sub}</span>}
      </span>
    </div>
  )
}
