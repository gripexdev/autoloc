/* ------------------------------------------------------------------ *
 * AutoLoc — Entretien, conformité réglementaire et atelier
 * ------------------------------------------------------------------ */

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CircleDollarSign,
  Download,
  Gauge,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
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
  Tabs,
  Td,
  Th,
  Tr,
  Textarea,
} from '../components/ui.jsx'
import { useApp, useLookups } from '../store/AppStore.jsx'
import { MAINTENANCE_STATUS, MAINTENANCE_TYPES, vehicleAlerts } from '../lib/domain.js'
import { dateFR, daysBetween, downloadFile, dh, dhRound, nf, relativeDays, toCSV, todayISO, uid } from '../lib/utils.js'

const TABS = [
  { value: 'a_traiter', label: 'À traiter' },
  { value: 'planifie', label: 'Planifié' },
  { value: 'en_cours', label: 'En cours' },
  { value: 'termine', label: 'Historique' },
  { value: 'all', label: 'Tout' },
]

export default function Maintenance({ focusId, onClearFocus }) {
  const { data, actions } = useApp()
  const { vehicleById } = useLookups()

  const [tab, setTab] = useState('a_traiter')
  const [q, setQ] = useState('')
  const [type, setType] = useState('all')
  const [vehicleId, setVehicleId] = useState(focusId ?? 'all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  const today = todayISO()

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let list = data.maintenance.map((m) => {
      const due = m.dueDate ?? m.date
      const days = due ? daysBetween(today, due) : null
      const overdue = m.status !== 'termine' && days != null && days < 0
      const effective = overdue ? 'retard' : m.status
      return { m, vehicle: vehicleById[m.vehicleId], due, days, effective }
    })

    if (tab === 'a_traiter') list = list.filter((r) => r.effective === 'retard' || (r.effective === 'planifie' && r.days != null && r.days <= 30))
    else if (tab !== 'all') list = list.filter((r) => r.effective === tab)

    if (type !== 'all') list = list.filter((r) => r.m.type === type)
    if (vehicleId !== 'all') list = list.filter((r) => r.m.vehicleId === vehicleId)
    if (needle)
      list = list.filter((r) =>
        `${r.m.label} ${r.vehicle?.plate} ${r.vehicle?.brand} ${r.vehicle?.model} ${r.m.garage}`.toLowerCase().includes(needle),
      )

    return list.sort((a, b) => {
      const rank = { retard: 0, en_cours: 1, planifie: 2, termine: 3 }
      return (rank[a.effective] ?? 4) - (rank[b.effective] ?? 4) || (a.days ?? 9999) - (b.days ?? 9999)
    })
  }, [data.maintenance, tab, q, type, vehicleId, vehicleById, today])

  const counts = useMemo(() => {
    const all = data.maintenance.map((m) => {
      const due = m.dueDate ?? m.date
      const days = due ? daysBetween(today, due) : null
      const overdue = m.status !== 'termine' && days != null && days < 0
      return overdue ? 'retard' : m.status
    })
    return {
      a_traiter: all.filter((s) => s === 'retard').length + all.filter((s) => s === 'planifie').length,
      planifie: all.filter((s) => s === 'planifie').length,
      en_cours: all.filter((s) => s === 'en_cours').length,
      termine: all.filter((s) => s === 'termine').length,
      all: all.length,
    }
  }, [data.maintenance, today])

  const stats = useMemo(() => {
    const upcoming30 = data.maintenance.filter((m) => {
      if (m.status === 'termine') return false
      const d = daysBetween(today, m.dueDate ?? m.date)
      return d >= 0 && d <= 30
    })
    const overdue = data.maintenance.filter((m) => {
      if (m.status === 'termine') return false
      return daysBetween(today, m.dueDate ?? m.date) < 0
    })
    const spentYTD = data.maintenance
      .filter((m) => m.status === 'termine' && (m.date ?? '').slice(0, 4) === today.slice(0, 4))
      .reduce((t, m) => t + (m.cost ?? 0), 0)
    return { upcoming30, overdue, spentYTD, planned: upcoming30.reduce((t, m) => t + (m.cost ?? 0), 0) }
  }, [data.maintenance, today])

  const exportCSV = () =>
    downloadFile(
      `autoloc-entretien-${today}.csv`,
      toCSV(rows, [
        { label: 'Immatriculation', value: ({ vehicle }) => vehicle?.plate ?? '' },
        { label: 'Véhicule', value: ({ vehicle }) => (vehicle ? `${vehicle.brand} ${vehicle.model}` : '') },
        { label: 'Type', value: ({ m }) => MAINTENANCE_TYPES[m.type]?.label },
        { label: 'Libellé', value: ({ m }) => m.label },
        { label: 'Échéance', value: ({ due }) => due ?? '' },
        { label: 'Statut', value: ({ effective }) => MAINTENANCE_STATUS[effective]?.label },
        { label: 'Coût', value: ({ m }) => m.cost },
        { label: 'Prestataire', value: ({ m }) => m.garage },
      ]),
    )

  return (
    <div className="space-y-4 max-w-[1600px]">
      {/* ============================ Bandeau ============================ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Stat icon={AlertTriangle} label="Échéances dépassées" value={nf(stats.overdue.length)} sub="À régulariser sans délai" tone={stats.overdue.length ? 'rose' : 'jade'} />
        <Stat icon={CalendarClock} label="Sous 30 jours" value={nf(stats.upcoming30.length)} sub={`${dhRound(stats.planned)} de budget prévu`} tone="amber" />
        <Stat icon={Wrench} label="Immobilisations en cours" value={nf(data.vehicles.filter((v) => v.status === 'entretien').length)} sub="Véhicules à l'atelier" tone="signal" />
        <Stat icon={CircleDollarSign} label="Dépenses atelier" value={dhRound(stats.spentYTD)} sub={`Exercice ${today.slice(0, 4)}`} tone="ink" />
      </div>

      {stats.overdue.length > 0 && (
        <InfoNote tone="rose" icon={AlertTriangle}>
          <strong>{stats.overdue.length} échéance(s) réglementaire(s) dépassée(s).</strong> Un contrôle technique ou une
          assurance expirés interdisent la mise en location des véhicules concernés.
        </InfoNote>
      )}

      {/* ============================ Filtres ============================ */}
      <Card padded={false}>
        <div className="px-4 pt-1">
          <Tabs tabs={TABS.map((t) => ({ ...t, count: counts[t.value] }))} value={tab} onChange={setTab} />
        </div>
        <div className="flex flex-wrap items-center gap-2.5 px-4 py-3.5">
          <SearchInput value={q} onChange={setQ} placeholder="Véhicule, prestation, garage…" className="w-full sm:w-72" />
          <Select value={type} onChange={(e) => setType(e.target.value)} className="w-auto min-w-48">
            <option value="all">Tous les types</option>
            {Object.entries(MAINTENANCE_TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
          <Select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className="w-auto min-w-48">
            <option value="all">Tous les véhicules</option>
            {data.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} — {v.brand} {v.model}
              </option>
            ))}
          </Select>

          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" icon={Download} onClick={exportCSV}>
              Export
            </Button>
            <Button
              variant="accent"
              icon={Plus}
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              Planifier une intervention
            </Button>
          </div>
        </div>
      </Card>

      {/* ============================= Tableau ============================ */}
      <Card padded={false} className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="Rien à signaler"
            message="Aucune intervention ne correspond à ce filtre. La flotte est à jour."
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Véhicule</Th>
                <Th>Type</Th>
                <Th>Intervention</Th>
                <Th>Échéance</Th>
                <Th align="center">Compteur</Th>
                <Th>Prestataire</Th>
                <Th align="right">Coût</Th>
                <Th>Statut</Th>
                <Th align="right" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ m, vehicle, due, days, effective }) => (
                <Tr key={m.id}>
                  <Td>
                    <span className="font-mono text-[11px] font-semibold text-ink-700 bg-primary-100 px-1.5 py-0.5 rounded border border-line">
                      {vehicle?.plate ?? '—'}
                    </span>
                    <div className="text-[11.5px] text-ink-400 mt-1 truncate max-w-40">
                      {vehicle ? `${vehicle.brand} ${vehicle.model}` : 'Véhicule supprimé'}
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={MAINTENANCE_TYPES[m.type]?.tone ?? 'ink'} size="sm">
                      {MAINTENANCE_TYPES[m.type]?.label ?? m.type}
                    </Badge>
                  </Td>
                  <Td className="text-[12.5px] text-ink-700 max-w-60 truncate">{m.label}</Td>
                  <Td>
                    <div className="text-[12.5px] text-ink-700">{dateFR(due)}</div>
                    {m.status !== 'termine' && days != null && (
                      <div className={`text-[11px] ${days < 0 ? 'text-rose-600 font-medium' : days <= 30 ? 'text-amber-600' : 'text-ink-400'}`}>
                        {days < 0 ? `Dépassé de ${Math.abs(days)} j` : relativeDays(due)}
                      </div>
                    )}
                  </Td>
                  <Td align="center" className="tnum text-[12px] text-ink-500">
                    {m.mileage ? nf(m.mileage) : '—'}
                  </Td>
                  <Td className="text-[12px] text-ink-500 max-w-40 truncate">{m.garage || '—'}</Td>
                  <Td align="right" className="tnum text-ink-700">{m.cost ? dhRound(m.cost) : '—'}</Td>
                  <Td>
                    <StatusBadge status={effective} table={MAINTENANCE_STATUS} size="sm" />
                  </Td>
                  <Td align="right">
                    <div className="flex justify-end gap-0.5">
                      {m.status !== 'termine' && (
                        <IconButton
                          size="sm"
                          icon={Check}
                          label="Marquer comme terminé"
                          onClick={() => {
                            actions.updateMaintenance(m.id, { status: 'termine', date: today })
                            if (vehicle && m.type === 'reparation') {
                              actions.updateVehicle(vehicle.id, { status: 'disponible' })
                            }
                          }}
                        />
                      )}
                      <IconButton
                        size="sm"
                        icon={Pencil}
                        label="Modifier"
                        onClick={() => {
                          setEditing(m)
                          setFormOpen(true)
                        }}
                      />
                      <IconButton size="sm" icon={Trash2} label="Supprimer" onClick={() => setToDelete(m)} />
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {/* ====================== Vue conformité par véhicule ====================== */}
      <Card padded={false}>
        <div className="px-5 pt-5">
          <CardHeader
            icon={ShieldCheck}
            title="État de conformité de la flotte"
            subtitle="Contrôle technique, assurance et révision — vue synthétique"
          />
        </div>
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <Th>Véhicule</Th>
                <Th>Contrôle technique</Th>
                <Th>Assurance</Th>
                <Th>Révision (km)</Th>
                <Th align="center">Alertes</Th>
                <Th>Mise en location</Th>
              </tr>
            </thead>
            <tbody>
              {[...data.vehicles]
                .map((v) => ({ v, alerts: vehicleAlerts(v) }))
                .sort((a, b) => b.alerts.length - a.alerts.length || a.v.plate.localeCompare(b.v.plate))
                .map(({ v, alerts }) => {
                  const blocked = alerts.some((a) => a.level === 'critique')
                  const kmLeft = v.nextServiceKm - v.mileage
                  return (
                    <Tr key={v.id}>
                      <Td>
                        <span className="font-mono text-[11px] font-semibold text-ink-700 bg-primary-100 px-1.5 py-0.5 rounded border border-line">
                          {v.plate}
                        </span>
                        <div className="text-[11.5px] text-ink-400 mt-1">
                          {v.brand} {v.model}
                        </div>
                      </Td>
                      <Td>
                        <ConformityDate date={v.technicalControlExpiry} />
                      </Td>
                      <Td>
                        <ConformityDate date={v.insuranceExpiry} />
                      </Td>
                      <Td>
                        <div className="text-[12.5px] text-ink-700 tnum">{nf(v.nextServiceKm)} km</div>
                        <div className="mt-1 w-28">
                          <ProgressBar
                            value={Math.min(1, v.mileage / v.nextServiceKm)}
                            tone={kmLeft <= 0 ? 'rose' : kmLeft < 1500 ? 'amber' : 'jade'}
                          />
                        </div>
                        <div className={`text-[11px] mt-0.5 ${kmLeft <= 0 ? 'text-rose-600 font-medium' : 'text-ink-400'}`}>
                          {kmLeft <= 0 ? `Dépassée de ${nf(-kmLeft)} km` : `${nf(kmLeft)} km restants`}
                        </div>
                      </Td>
                      <Td align="center">
                        {alerts.length === 0 ? (
                          <Badge tone="jade" size="sm" dot>
                            Aucune
                          </Badge>
                        ) : (
                          <Badge tone={blocked ? 'rose' : 'amber'} size="sm">
                            {alerts.length}
                          </Badge>
                        )}
                      </Td>
                      <Td>
                        {blocked ? (
                          <Badge tone="rose" size="sm" dot>
                            Bloquée
                          </Badge>
                        ) : (
                          <Badge tone="jade" size="sm" dot>
                            Autorisée
                          </Badge>
                        )}
                      </Td>
                    </Tr>
                  )
                })}
            </tbody>
          </Table>
        </div>
      </Card>

      <MaintenanceForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        record={editing}
        defaultVehicleId={vehicleId !== 'all' ? vehicleId : ''}
      />

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => actions.deleteMaintenance(toDelete.id)}
        title="Supprimer l'intervention"
        message={`« ${toDelete?.label} » sera retirée du suivi d'entretien.`}
        confirmLabel="Supprimer"
      />
    </div>
  )
}

function ConformityDate({ date }) {
  const days = daysBetween(todayISO(), date)
  const tone = days < 0 ? 'rose' : days <= 30 ? 'amber' : 'jade'
  return (
    <div>
      <div className="text-[12.5px] text-ink-700">{dateFR(date)}</div>
      <div
        className={`text-[11px] ${
          tone === 'rose' ? 'text-rose-600 font-medium' : tone === 'amber' ? 'text-amber-600' : 'text-ink-400'
        }`}
      >
        {days < 0 ? `Expiré depuis ${Math.abs(days)} j` : `Dans ${days} j`}
      </div>
    </div>
  )
}

function Stat({ icon: Icon, label, value, sub, tone }) {
  const tones = {
    signal: 'bg-signal-50 text-signal-600',
    jade: 'bg-jade-50 text-jade-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    ink: 'bg-primary-100 text-ink-600',
  }
  return (
    <Card className="flex items-start gap-3.5 kpi-card">
      <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${tones[tone]}`}>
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

/* ====================== Formulaire intervention ====================== */

const emptyRecord = () => ({
  vehicleId: '',
  type: 'entretien',
  label: '',
  dueDate: todayISO(),
  date: null,
  mileage: '',
  cost: '',
  garage: '',
  status: 'planifie',
  notes: '',
})

function MaintenanceForm({ open, onClose, record, defaultVehicleId }) {
  const { data, actions } = useApp()
  const [form, setForm] = useState(emptyRecord)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm(
      record
        ? { ...emptyRecord(), ...record }
        : { ...emptyRecord(), vehicleId: defaultVehicleId || data.vehicles[0]?.id || '' },
    )
  }, [open, record, defaultVehicleId, data.vehicles])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const vehicle = data.vehicles.find((v) => v.id === form.vehicleId)

  const submit = () => {
    const e = {}
    if (!form.vehicleId) e.vehicleId = 'Sélectionnez un véhicule'
    if (!form.label.trim()) e.label = 'Décrivez l’intervention'
    if (!form.dueDate) e.dueDate = 'Date requise'
    setErrors(e)
    if (Object.keys(e).length) return

    const payload = {
      ...form,
      mileage: form.mileage === '' ? null : Number(form.mileage),
      cost: form.cost === '' ? 0 : Number(form.cost),
    }

    if (record) actions.updateMaintenance(record.id, payload)
    else actions.addMaintenance({ ...payload, id: uid('mnt') })

    // Un véhicule envoyé à l'atelier est retiré de la flotte louable
    if (!record && ['reparation', 'entretien'].includes(form.type) && form.status === 'en_cours' && vehicle) {
      actions.updateVehicle(vehicle.id, { status: 'entretien' })
    }
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      icon={Wrench}
      title={record ? "Modifier l'intervention" : 'Planifier une intervention'}
      subtitle="Entretien, contrôle technique, assurance ou réparation"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="accent" icon={Check} onClick={submit}>
            {record ? 'Enregistrer' : 'Planifier'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Véhicule" required error={errors.vehicleId}>
          <Select value={form.vehicleId} onChange={(e) => set({ vehicleId: e.target.value })}>
            <option value="">— Sélectionner —</option>
            {data.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} — {v.brand} {v.model} ({nf(v.mileage)} km)
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Type d'intervention">
            <Select value={form.type} onChange={(e) => set({ type: e.target.value })}>
              {Object.entries(MAINTENANCE_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Statut">
            <Select value={form.status} onChange={(e) => set({ status: e.target.value })}>
              {Object.entries(MAINTENANCE_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Libellé" required error={errors.label}>
          <Input
            value={form.label}
            onChange={(e) => set({ label: e.target.value })}
            placeholder="ex. Remplacement plaquettes avant"
            className={errors.label ? 'border-rose-400' : ''}
          />
        </Field>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Échéance" required error={errors.dueDate}>
            <Input type="date" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
          </Field>
          <Field label="Compteur (km)">
            <Input type="number" value={form.mileage} onChange={(e) => set({ mileage: e.target.value })} placeholder={vehicle ? String(vehicle.mileage) : ''} />
          </Field>
          <Field label="Coût (DH)">
            <Input type="number" value={form.cost} onChange={(e) => set({ cost: e.target.value })} placeholder="0" />
          </Field>
        </div>

        <Field label="Prestataire">
          <Input value={form.garage} onChange={(e) => set({ garage: e.target.value })} placeholder="Garage, réseau agréé, assureur…" />
        </Field>

        <Field label="Notes">
          <Textarea rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Pièces commandées, immobilisation prévue…" />
        </Field>

        {vehicle && (
          <InfoNote tone="ink" icon={Gauge}>
            {vehicle.plate} affiche {nf(vehicle.mileage)} km. Prochaine révision prévue à {nf(vehicle.nextServiceKm)} km.
          </InfoNote>
        )}
      </div>
    </Modal>
  )
}
