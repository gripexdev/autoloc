/* ------------------------------------------------------------------ *
 * AutoLoc — Réservations : liste, filtres, fiche contrat & états des lieux
 * ------------------------------------------------------------------ */

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRightLeft,
  Ban,
  CalendarDays,
  Check,
  ClipboardCheck,
  Download,
  FileText,
  Filter,
  Fuel,
  Gauge,
  KeyRound,
  MapPin,
  Pencil,
  Play,
  Plus,
  Receipt,
  TicketCheck,
  Trash2,
  User,
  Car as CarIcon,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  InfoNote,
  Input,
  Modal,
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
import ReservationForm from '../components/ReservationForm.jsx'
import { useApp, useLookups } from '../store/AppStore.jsx'
import {
  AGENCY_NAMES,
  DAMAGE_ZONES,
  FUEL_LEVELS,
  OPTIONS,
  PAYMENT_STATUS,
  RESERVATION_STATUS,
  checkoutCharges,
  nextInvoiceNumber,
} from '../lib/domain.js'
import { dateFR, daysBetween, downloadFile, dh, dhRound, nf, rentalDays, toCSV, todayISO } from '../lib/utils.js'

const STATUS_TABS = [
  { value: 'all', label: 'Toutes' },
  { value: 'devis', label: 'Devis' },
  { value: 'confirmee', label: 'Confirmées' },
  { value: 'en_cours', label: 'En cours' },
  { value: 'terminee', label: 'Terminées' },
  { value: 'annulee', label: 'Annulées' },
]

export default function Reservations({ focusId, onClearFocus }) {
  const { data, actions } = useApp()
  const { clientName, vehicleName, clientById, vehicleById } = useLookups()

  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [period, setPeriod] = useState('all')
  const [agency, setAgency] = useState('all')
  const [sort, setSort] = useState({ key: 'startDate', dir: 'desc' })
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [detailId, setDetailId] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  useEffect(() => {
    if (focusId) {
      setDetailId(focusId)
      setTab('all')
      onClearFocus?.()
    }
  }, [focusId, onClearFocus])

  const today = todayISO()

  const counts = useMemo(() => {
    const c = { all: data.reservations.length }
    Object.keys(RESERVATION_STATUS).forEach((k) => {
      c[k] = data.reservations.filter((r) => r.status === k).length
    })
    return c
  }, [data.reservations])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let list = data.reservations

    if (tab !== 'all') list = list.filter((r) => r.status === tab)

    if (period !== 'all') {
      const from = { week: today, month: `${today.slice(0, 7)}-01`, past: '0000-01-01' }[period]
      const to = { week: `${today.slice(0, 7)}-31`, month: `${today.slice(0, 7)}-31`, past: today }[period]
      list = list.filter((r) => r.startDate >= from && r.startDate <= to)
    }

    if (agency !== 'all') list = list.filter((r) => r.pickupBranch === agency)

    if (needle) {
      list = list.filter(
        (r) =>
          r.ref.toLowerCase().includes(needle) ||
          clientName(r.clientId).toLowerCase().includes(needle) ||
          vehicleName(r.vehicleId).toLowerCase().includes(needle) ||
          (vehicleById[r.vehicleId]?.plate ?? '').toLowerCase().includes(needle),
      )
    }

    const dir = sort.dir === 'asc' ? 1 : -1
    return [...list].sort((a, b) => {
      const get = (r) =>
        sort.key === 'client'
          ? clientName(r.clientId)
          : sort.key === 'vehicle'
            ? vehicleName(r.vehicleId)
            : sort.key === 'plate'
              ? vehicleById[r.vehicleId]?.plate ?? ''
              : r[sort.key]
      const av = get(a)
      const bv = get(b)
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir
      return String(av ?? '').localeCompare(String(bv ?? ''), 'fr') * dir
    })
  }, [data.reservations, tab, q, period, agency, sort, clientName, vehicleName, vehicleById, today])

  const totals = useMemo(
    () => ({
      count: rows.length,
      revenue: rows.filter((r) => ['confirmee', 'en_cours', 'terminee'].includes(r.status)).reduce((t, r) => t + r.subtotal, 0),
      days: rows.reduce((t, r) => t + rentalDays(r.startDate, r.endDate), 0),
    }),
    [rows],
  )

  const toggleSort = (key) =>
    setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))

  const exportCSV = () => {
    const csv = toCSV(rows, [
      { label: 'Référence', value: (r) => r.ref },
      { label: 'Statut', value: (r) => RESERVATION_STATUS[r.status]?.label },
      { label: 'Client', value: (r) => clientName(r.clientId) },
      { label: 'Immatriculation', value: (r) => vehicleById[r.vehicleId]?.plate ?? '' },
      { label: 'Véhicule', value: (r) => vehicleName(r.vehicleId) },
      { label: 'Départ', value: (r) => r.startDate },
      { label: 'Retour', value: (r) => r.endDate },
      { label: 'Jours', value: (r) => rentalDays(r.startDate, r.endDate) },
      { label: 'Agence départ', value: (r) => r.pickupBranch },
      { label: 'Total HT', value: (r) => r.subtotal?.toFixed(2) },
      { label: 'TVA', value: (r) => r.vat?.toFixed(2) },
      { label: 'Total TTC', value: (r) => r.total?.toFixed(2) },
      { label: 'Règlement', value: (r) => PAYMENT_STATUS[r.paymentStatus]?.label },
    ])
    downloadFile(`autoloc-reservations-${todayISO()}.csv`, csv)
  }

  const detail = detailId ? data.reservations.find((r) => r.id === detailId) : null

  return (
    <div className="space-y-4 max-w-[1600px]">
      {/* ============================ Filtres ============================ */}
      <Card padded={false}>
        <div className="px-4 pt-1">
          <Tabs
            tabs={STATUS_TABS.map((t) => ({ ...t, count: counts[t.value] }))}
            value={tab}
            onChange={setTab}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 px-4 py-3.5">
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="Référence, client, immatriculation…"
            className="w-full sm:w-72"
          />
          <Select value={period} onChange={(e) => setPeriod(e.target.value)} className="w-auto min-w-40">
            <option value="all">Toutes les périodes</option>
            <option value="week">Ce mois-ci</option>
            <option value="month">Début du mois</option>
            <option value="past">Historique (passé)</option>
          </Select>
          <Select value={agency} onChange={(e) => setAgency(e.target.value)} className="w-auto min-w-44">
            <option value="all">Toutes les agences</option>
            {AGENCY_NAMES.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </Select>

          <div className="ml-auto flex items-center gap-2">
            <span className="text-[12px] text-ink-400 tnum hidden md:block">
              {nf(totals.count)} contrat(s) · {nf(totals.days)} jours · {dhRound(totals.revenue)} HT
            </span>
            <Button variant="outline" size="md" icon={Download} onClick={exportCSV}>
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
              Nouvelle réservation
            </Button>
          </div>
        </div>
      </Card>

      {/* ============================= Tableau ============================ */}
      <Card padded={false} className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={TicketCheck}
            title="Aucune réservation"
            message="Aucun contrat ne correspond aux filtres sélectionnés."
            action={
              <Button
                variant="outline"
                icon={Plus}
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                Créer une réservation
              </Button>
            }
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <SortTh label="Référence" k="ref" sort={sort} onSort={toggleSort} />
                <SortTh label="Client" k="client" sort={sort} onSort={toggleSort} />
                <SortTh label="Véhicule" k="plate" sort={sort} onSort={toggleSort} />
                <SortTh label="Période" k="startDate" sort={sort} onSort={toggleSort} />
                <Th align="center">Durée</Th>
                <SortTh label="Total TTC" k="total" sort={sort} onSort={toggleSort} align="right" />
                <Th>Règlement</Th>
                <Th>Statut</Th>
                <Th align="right" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const v = vehicleById[r.vehicleId]
                const c = clientById[r.clientId]
                const isLate = ['confirmee', 'en_cours'].includes(r.status) && r.endDate < today
                return (
                  <Tr key={r.id} onClick={() => setDetailId(r.id)}>
                    <Td>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] font-semibold text-ink-800">{r.ref}</span>
                        {isLate && (
                          <span title="Retour dépassé">
                            <AlertTriangle className="size-3.5 text-rose-500" />
                          </span>
                        )}
                      </div>
                    </Td>
                    <Td>
                      <div className="min-w-0">
                        <div className="text-[13px] text-ink-800 truncate max-w-45">{clientName(r.clientId)}</div>
                        {c?.blacklisted && (
                          <span className="text-[10.5px] text-rose-600 font-medium">Liste noire</span>
                        )}
                      </div>
                    </Td>
                    <Td>
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] font-semibold text-ink-600 bg-primary-100 px-1.5 py-0.5 rounded border border-line">
                          {v?.plate ?? '—'}
                        </span>
                        <div className="text-[11.5px] text-ink-400 mt-1 truncate max-w-40">
                          {v ? `${v.brand} ${v.model}` : 'Véhicule supprimé'}
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <div className="text-[12.5px] text-ink-700 whitespace-nowrap">
                        {dateFR(r.startDate, { day: '2-digit', month: '2-digit', year: '2-digit' })}
                        <ArrowRightLeft className="inline size-3 mx-1.5 text-ink-300" />
                        {dateFR(r.endDate, { day: '2-digit', month: '2-digit', year: '2-digit' })}
                      </div>
                    </Td>
                    <Td align="center" className="tnum text-ink-600">
                      {rentalDays(r.startDate, r.endDate)} j
                    </Td>
                    <Td align="right" className="font-semibold text-ink-900 tnum">
                      {dhRound(r.total)}
                    </Td>
                    <Td>
                      <StatusBadge status={r.paymentStatus} table={PAYMENT_STATUS} size="sm" />
                    </Td>
                    <Td>
                      <StatusBadge status={r.status} table={RESERVATION_STATUS} size="sm" />
                    </Td>
                    <Td align="right">
                      <div className="flex items-center justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
                        <IconButton
                          size="sm"
                          variant="ghost"
                          icon={Pencil}
                          label="Modifier"
                          onClick={() => {
                            setEditing(r)
                            setFormOpen(true)
                          }}
                        />
                        <IconButton size="sm" variant="ghost" icon={Trash2} label="Supprimer" onClick={() => setToDelete(r)} />
                      </div>
                    </Td>
                  </Tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Card>

      {/* ============================ Modales ============================ */}
      <ReservationForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        reservation={editing}
      />

      {detail && (
        <ReservationDetail
          reservation={detail}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setEditing(detail)
            setFormOpen(true)
            setDetailId(null)
          }}
        />
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => actions.deleteReservation(toDelete.id)}
        title="Supprimer la réservation"
        message={`La réservation ${toDelete?.ref} sera définitivement supprimée. Cette action est irréversible.`}
        confirmLabel="Supprimer"
      />
    </div>
  )
}

function SortTh({ label, k, sort, onSort, align = 'left' }) {
  const active = sort.key === k
  return (
    <Th align={align}>
      <button
        type="button"
        onClick={() => onSort(k)}
        className={`inline-flex items-center gap-1 hover:text-ink-800 transition-colors ${active ? 'text-ink-800' : ''}`}
      >
        {label}
        <span className={`text-[9px] ${active ? 'opacity-100' : 'opacity-25'}`}>
          {active && sort.dir === 'asc' ? '▲' : '▼'}
        </span>
      </button>
    </Th>
  )
}

/* ====================== Fiche détaillée du contrat ====================== */

function ReservationDetail({ reservation: r, onClose, onEdit }) {
  const { data, actions, toast } = useApp()
  const { clientName, vehicleById, clientById } = useLookups()
  const [tab, setTab] = useState('contrat')
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [invoiceOpen, setInvoiceOpen] = useState(false)

  const vehicle = vehicleById[r.vehicleId]
  const client = clientById[r.clientId]
  const today = todayISO()
  const days = rentalDays(r.startDate, r.endDate)

  const linkedInvoice = data.invoices.find((i) => i.reservationId === r.id)

  const canStart = r.status === 'confirmee' && r.startDate <= today
  const canFinish = r.status === 'en_cours'
  const canConfirm = r.status === 'devis'
  const canCancel = ['devis', 'confirmee'].includes(r.status)

  const charges = checkoutCharges(r, vehicle, r.checkin)

  const transition = (status) => actions.setReservationStatus(r.id, status)

  return (
    <>
      <Modal
        open
        onClose={onClose}
        size="lg"
        icon={TicketCheck}
        title={r.ref}
        subtitle={`${clientName(r.clientId)} · ${vehicle ? `${vehicle.brand} ${vehicle.model} (${vehicle.plate})` : 'véhicule supprimé'}`}
        footer={
          <>
            <div className="mr-auto flex flex-wrap items-center gap-2">
              {canConfirm && (
                <Button size="sm" variant="outline" icon={Check} onClick={() => transition('confirmee')}>
                  Confirmer
                </Button>
              )}
              {canStart && (
                <Button size="sm" variant="accent" icon={Play} onClick={() => transition('en_cours')}>
                  Départ véhicule
                </Button>
              )}
              {canFinish && (
                <Button size="sm" variant="accent" icon={ClipboardCheck} onClick={() => setCheckoutOpen(true)}>
                  Enregistrer le retour
                </Button>
              )}
              {canCancel && (
                <Button size="sm" variant="danger" icon={Ban} onClick={() => transition('annulee')}>
                  Annuler
                </Button>
              )}
            </div>
            <Button variant="ghost" onClick={onClose}>
              Fermer
            </Button>
            <Button variant="primary" icon={Pencil} onClick={onEdit}>
              Modifier
            </Button>
          </>
        }
      >
        {/* Bandeau statut */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <StatusBadge status={r.status} table={RESERVATION_STATUS} />
          <StatusBadge status={r.paymentStatus} table={PAYMENT_STATUS} />
          {r.endDate < today && r.status === 'en_cours' && (
            <Badge tone="rose" dot>
              Retour dépassé de {Math.abs(daysBetween(today, r.endDate))} j
            </Badge>
          )}
          {client?.blacklisted && <Badge tone="rose">Client en liste noire</Badge>}
        </div>

        <Tabs
          className="mb-4"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'contrat', label: 'Contrat', icon: FileText },
            { value: 'etats', label: 'États des lieux', icon: ClipboardCheck },
            { value: 'facture', label: 'Facturation', icon: Receipt },
          ]}
        />

        {tab === 'contrat' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Info label="Départ" value={dateFR(r.startDate)} sub={r.startTime ? `${r.startTime} · ${r.pickupBranch}` : r.pickupBranch} />
              <Info label="Retour" value={dateFR(r.endDate)} sub={r.endTime ? `${r.endTime} · ${r.returnBranch}` : r.returnBranch} />
              <Info label="Durée" value={`${days} jour${days > 1 ? 's' : ''}`} sub={`${dh(vehicle?.dailyRate ?? 0)} / jour`} />
              <Info label="Kilométrage inclus" value={`${nf((vehicle?.kmIncluded ?? 0) * days)} km`} sub={`${vehicle?.kmIncluded ?? 0} km/jour`} />
            </div>

            <div className="rounded-xl border border-line overflow-hidden">
              <div className="px-4 py-2.5 bg-primary-50 border-b border-line">
                <h4 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600">Détail tarifaire</h4>
              </div>
              <div className="p-4 space-y-2 text-[13px]">
                <Line label={`Location ${days} j × ${dh(vehicle?.dailyRate ?? 0)}`} value={dh(r.base)} />
                {r.discount > 0 && (
                  <Line label={`Remise longue durée (−${Math.round(r.discountRate * 100)} %)`} value={`− ${dh(r.discount)}`} tone="jade" />
                )}
                {(r.optionIds ?? []).map((id) => {
                  const o = OPTIONS.find((x) => x.id === id)
                  if (!o) return null
                  return <Line key={id} label={o.label} value={dh(o.once ? o.price : o.price * days)} />
                })}
                <div className="pt-2 border-t border-line">
                  <Line label="Total HT" value={dh(r.subtotal)} strong />
                  <Line label="TVA 20 %" value={dh(r.vat)} />
                </div>
              </div>
              <div className="px-4 py-3 bg-ink-950 flex items-center justify-between">
                <span className="text-[12px] text-ink-300">Total TTC</span>
                <span className="font-display text-xl font-bold text-white tnum">{dh(r.total)}</span>
              </div>
              <div className="px-4 py-2.5 bg-primary-50/70 flex items-center justify-between text-[12.5px]">
                <span className="text-ink-500">Caution / empreinte CB</span>
                <span className="font-medium text-ink-800 tnum">{dh(r.deposit)}</span>
              </div>
            </div>

            {r.notes && (
              <InfoNote tone="amber" icon={AlertTriangle}>
                <strong>Note interne :</strong> {r.notes}
              </InfoNote>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <MiniCard icon={User} title="Client" onOpen={() => {}}>
                <div className="text-[13.5px] font-medium text-ink-900">
                  {client?.type === 'entreprise' ? client.company : `${client?.firstName} ${client?.lastName}`}
                </div>
                <div className="text-[12px] text-ink-500 mt-0.5">{client?.phone}</div>
                <div className="text-[12px] text-ink-400">{client?.email}</div>
                <div className="text-[12px] text-ink-400 mt-1">
                  Permis {client?.licenseNumber || '—'}
                </div>
              </MiniCard>
              <MiniCard icon={CarIcon} title="Véhicule">
                <div className="text-[13.5px] font-medium text-ink-900">
                  {vehicle ? `${vehicle.brand} ${vehicle.model}` : '—'}
                </div>
                <div className="font-mono text-[12px] text-ink-500 mt-0.5">{vehicle?.plate}</div>
                <div className="text-[12px] text-ink-400 mt-1">
                  {vehicle?.fuel} · {vehicle?.transmission} · {vehicle?.seats} places
                </div>
                <div className="text-[12px] text-ink-400">
                  Compteur actuel : {nf(vehicle?.mileage)} km
                </div>
              </MiniCard>
            </div>
          </div>
        )}

        {tab === 'etats' && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <EtatCard
                title="État des lieux — départ"
                data={r.checkout}
                empty="Non renseigné. À remplir lors de la remise des clés."
                onFill={() => setCheckoutOpen(true)}
                fillLabel="Saisir le départ"
              />
              <EtatCard
                title="État des lieux — retour"
                data={r.checkin}
                empty="En attente du retour du véhicule."
                onFill={() => setCheckoutOpen(true)}
                fillLabel="Saisir le retour"
                disabled={r.status !== 'en_cours'}
              />
            </div>

            {r.checkin && r.checkout && (
              <div className="rounded-xl border border-line overflow-hidden">
                <div className="px-4 py-2.5 bg-primary-50 border-b border-line flex items-center gap-2">
                  <Gauge className="size-4 text-ink-400" />
                  <h4 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600">Frais de retour</h4>
                </div>
                <div className="p-4 space-y-2 text-[13px]">
                  <Line
                    label={`Kilométrage parcouru (${nf(charges.driven ?? 0)} km sur ${nf(charges.allowance ?? 0)} inclus)`}
                    value={charges.extraKm > 0 ? `${nf(charges.extraKm)} km excédentaires` : 'Dans le forfait'}
                    tone={charges.extraKm > 0 ? 'rose' : 'jade'}
                  />
                  {charges.amount > 0 && <Line label="Facturation km supplémentaires" value={dh(charges.amount)} />}
                  {charges.fuelAmount > 0 && <Line label="Complément carburant" value={dh(charges.fuelAmount)} />}
                  {charges.damages > 0 && <Line label="Dommages constatés" value={dh(charges.damages)} />}
                  <div className="pt-2 border-t border-line">
                    <Line label="Total des frais de retour" value={dh(charges.total)} strong />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'facture' && (
          <div className="space-y-4">
            {linkedInvoice ? (
              <div className="rounded-xl border border-line p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="font-mono text-[14px] font-semibold text-ink-900">{linkedInvoice.number}</div>
                    <div className="text-[12.5px] text-ink-500 mt-1">
                      Émise le {dateFR(linkedInvoice.date)} · échéance {dateFR(linkedInvoice.dueDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-xl font-bold text-ink-900 tnum">{dh(linkedInvoice.total)}</div>
                    <Badge tone={linkedInvoice.status === 'payee' ? 'jade' : linkedInvoice.status === 'en_retard' ? 'rose' : 'violet'} size="sm">
                      {linkedInvoice.status === 'payee' ? 'Payée' : linkedInvoice.status === 'en_retard' ? 'En retard' : 'Envoyée'}
                    </Badge>
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={Receipt}
                title="Aucune facture émise"
                message="Générez la facture à partir du contrat dès que la location est terminée."
                action={
                  <Button variant="accent" icon={Receipt} onClick={() => setInvoiceOpen(true)}>
                    Générer la facture
                  </Button>
                }
              />
            )}

            <div className="grid sm:grid-cols-3 gap-3">
              <Info label="Total HT" value={dh(r.subtotal)} />
              <Info label="TVA" value={dh(r.vat)} />
              <Info label="Total TTC" value={dh(r.total)} />
            </div>

            {r.status === 'terminee' && (
              <InfoNote tone="jade" icon={Check}>
                Location clôturée. Le véhicule a été remis en flotte et le compteur mis à jour.
              </InfoNote>
            )}
          </div>
        )}
      </Modal>

      {checkoutOpen && (
        <CheckoutModal
          reservation={r}
          vehicle={vehicle}
          onClose={() => setCheckoutOpen(false)}
          onSave={(patch, finish) => {
            actions.updateReservation(r.id, patch)
            if (finish) {
              actions.updateReservation(r.id, { status: 'terminee' })
              if (patch.checkin?.mileage && vehicle) {
                actions.updateVehicle(vehicle.id, {
                  mileage: Math.max(vehicle.mileage, patch.checkin.mileage),
                })
              }
              toast('Location clôturée — véhicule remis en flotte')
            } else {
              toast('État des lieux enregistré')
            }
            setCheckoutOpen(false)
          }}
        />
      )}

      {invoiceOpen && (
        <InvoiceModal
          reservation={r}
          onClose={() => setInvoiceOpen(false)}
          onSave={(inv) => {
            actions.addInvoice(inv)
            setInvoiceOpen(false)
          }}
        />
      )}
    </>
  )
}

/* --------------------------- Sous-composants --------------------------- */

function Info({ label, value, sub }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-medium uppercase tracking-wider text-ink-400">{label}</div>
      <div className="text-[14px] font-semibold text-ink-900 mt-1">{value}</div>
      {sub && <div className="text-[11.5px] text-ink-400 mt-0.5 truncate">{sub}</div>}
    </div>
  )
}

function Line({ label, value, strong, tone }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={strong ? 'font-semibold text-ink-900' : 'text-ink-500'}>{label}</span>
      <span className={`tnum shrink-0 ${strong ? 'font-semibold text-ink-900' : tone === 'jade' ? 'text-jade-600' : tone === 'rose' ? 'text-rose-600' : 'text-ink-700'}`}>
        {value}
      </span>
    </div>
  )
}

function MiniCard({ icon: Icon, title, children }) {
  return (
    <div className="rounded-xl border border-line p-3.5">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="size-3.5 text-ink-400" />
        <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-500">{title}</span>
      </div>
      {children}
    </div>
  )
}

function EtatCard({ title, data: etat, empty, onFill, fillLabel, disabled }) {
  return (
    <div className="rounded-xl border border-line overflow-hidden">
      <div className="px-4 py-2.5 bg-primary-50 border-b border-line flex items-center justify-between">
        <h4 className="text-[12.5px] font-semibold text-ink-700">{title}</h4>
        {etat && <Badge tone="jade" size="sm" dot>Renseigné</Badge>}
      </div>
      {etat ? (
        <div className="p-4 space-y-2.5 text-[13px]">
          <div className="flex items-center justify-between">
            <span className="text-ink-500 flex items-center gap-1.5">
              <Gauge className="size-3.5" /> Compteur
            </span>
            <span className="font-medium tnum">{nf(etat.mileage)} km</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-500 flex items-center gap-1.5">
              <Fuel className="size-3.5" /> Carburant
            </span>
            <span className="font-medium">{etat.fuel}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-500 flex items-center gap-1.5">
              <CalendarDays className="size-3.5" /> Date
            </span>
            <span className="font-medium">{dateFR(etat.date)}</span>
          </div>
          <div>
            <span className="text-ink-500">Dommages</span>
            {etat.damages?.length ? (
              <ul className="mt-1.5 space-y-1">
                {etat.damages.map((d, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 text-[12.5px] bg-primary-50 rounded-lg px-2.5 py-1.5">
                    <span className="text-ink-700 truncate">{d.zone}</span>
                    <span className="text-ink-500 shrink-0 tnum">{dh(d.cost)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12.5px] text-jade-600 mt-1">Aucun dommage signalé</p>
            )}
          </div>
          <Button size="sm" variant="ghost" icon={Pencil} onClick={onFill} className="w-full">
            Corriger
          </Button>
        </div>
      ) : (
        <div className="p-4">
          <p className="text-[12.5px] text-ink-400 mb-3">{empty}</p>
          <Button size="sm" variant="outline" icon={Plus} onClick={onFill} disabled={disabled} className="w-full">
            {fillLabel}
          </Button>
        </div>
      )}
    </div>
  )
}

/* ===================== État des lieux / retour ===================== */

function CheckoutModal({ reservation: r, vehicle, onClose, onSave }) {
  const isReturn = r.status === 'en_cours'
  const [mileage, setMileage] = useState(r.checkin?.mileage ?? vehicle?.mileage ?? 0)
  const [fuel, setFuel] = useState(r.checkin?.fuel ?? 'Plein')
  const [damages, setDamages] = useState(r.checkin?.damages ?? [])
  const [zone, setZone] = useState(DAMAGE_ZONES[0])
  const [severity, setSeverity] = useState('leger')
  const [cost, setCost] = useState('')

  const preview = isReturn
    ? checkoutCharges(r, vehicle, { mileage: Number(mileage), fuel, damages: damages.map((d) => ({ ...d, cost: Number(d.cost) || 0 })) })
    : null

  const save = (finish) => {
    const etat = {
      mileage: Number(mileage),
      fuel,
      date: todayISO(),
      damages: damages.map((d) => ({ ...d, cost: Number(d.cost) || 0 })),
    }
    onSave(isReturn ? { checkin: etat } : { checkout: etat }, finish)
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      icon={ClipboardCheck}
      title={isReturn ? 'Enregistrer le retour' : "État des lieux au départ"}
      subtitle={`${r.ref} · ${vehicle?.plate ?? ''}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          {isReturn ? (
            <>
              <Button variant="outline" onClick={() => save(false)}>
                Enregistrer sans clôturer
              </Button>
              <Button variant="accent" icon={Check} onClick={() => save(true)}>
                Clôturer la location
              </Button>
            </>
          ) : (
            <Button variant="accent" icon={Check} onClick={() => save(false)}>
              Enregistrer
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kilométrage au compteur" required>
            <Input type="number" min="0" value={mileage} onChange={(e) => setMileage(e.target.value)} />
          </Field>
          <Field label="Niveau de carburant" required>
            <Select value={fuel} onChange={(e) => setFuel(e.target.value)}>
              {FUEL_LEVELS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600">Dommages constatés</h4>
            <span className="text-[11.5px] text-ink-400">{damages.length} élément(s)</span>
          </div>

          {damages.length > 0 && (
            <ul className="space-y-1.5 mb-3">
              {damages.map((d, i) => (
                <li key={i} className="flex items-center gap-2 rounded-lg border border-line bg-primary-50 px-3 py-2">
                  <span className="text-[12.5px] text-ink-700 flex-1 truncate">{d.zone}</span>
                  <Badge tone={d.severity === 'grave' ? 'rose' : d.severity === 'moyen' ? 'amber' : 'jade'} size="sm">
                    {d.severity}
                  </Badge>
                  <span className="text-[12.5px] font-medium tnum w-20 text-right">{dh(d.cost)}</span>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    icon={Trash2}
                    label="Retirer"
                    onClick={() => setDamages(damages.filter((_, j) => j !== i))}
                  />
                </li>
              ))}
            </ul>
          )}

          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 items-end">
            <Field label="Zone">
              <Select value={zone} onChange={(e) => setZone(e.target.value)}>
                {DAMAGE_ZONES.map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </Select>
            </Field>
            <Field label="Gravité">
              <Select value={severity} onChange={(e) => setSeverity(e.target.value)} className="w-28">
                <option value="leger">Léger</option>
                <option value="moyen">Moyen</option>
                <option value="grave">Grave</option>
              </Select>
            </Field>
            <Field label="Frais (DH)">
              <Input type="number" min="0" value={cost} onChange={(e) => setCost(e.target.value)} className="w-24" placeholder="0" />
            </Field>
            <Button
              variant="outline"
              icon={Plus}
              onClick={() => {
                if (!zone) return
                setDamages([...damages, { zone, severity, cost: Number(cost) || 0 }])
                setCost('')
              }}
            >
              Ajouter
            </Button>
          </div>
        </div>

        {preview && (
          <div className="rounded-xl border border-line overflow-hidden">
            <div className="px-4 py-2.5 bg-primary-50 border-b border-line">
              <h4 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600">Frais de retour estimés</h4>
            </div>
            <div className="p-4 space-y-2 text-[13px]">
              <Line label="Kilométrage parcouru" value={`${nf(preview.driven ?? 0)} km`} />
              <Line label="Forfait inclus" value={`${nf(preview.allowance ?? 0)} km`} />
              <Line
                label="Km excédentaires"
                value={preview.extraKm ? `${nf(preview.extraKm)} km → ${dh(preview.amount)}` : 'Aucun'}
                tone={preview.extraKm ? 'rose' : 'jade'}
              />
              {preview.fuelAmount > 0 && <Line label="Complément carburant" value={dh(preview.fuelAmount)} tone="rose" />}
              {preview.damages > 0 && <Line label="Dommages" value={dh(preview.damages)} tone="rose" />}
              <div className="pt-2 border-t border-line">
                <Line label="Total à facturer en sus" value={dh(preview.total)} strong />
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

/* ======================== Génération de facture ======================== */

function InvoiceModal({ reservation: r, onClose, onSave }) {
  const { data } = useApp()
  const { clientById } = useLookups()
  const client = clientById[r.clientId]
  const isPro = client?.type === 'entreprise'

  const [form, setForm] = useState({
    number: nextInvoiceNumber(data.invoices),
    date: todayISO(),
    dueDate: isPro ? addDaysISO(todayISO(), 30) : todayISO(),
    method: isPro ? 'Virement' : 'Carte bancaire',
    notes: '',
  })

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      icon={Receipt}
      title="Générer la facture"
      subtitle={`Contrat ${r.ref} · ${dh(r.total)} TTC`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant="accent"
            icon={Receipt}
            onClick={() =>
              onSave({
                id: `inv_${Date.now().toString(36)}`,
                ...form,
                reservationId: r.id,
                clientId: r.clientId,
                subtotal: r.subtotal,
                vat: r.vat,
                total: r.total,
                status: 'envoyee',
                paidAt: null,
              })
            }
          >
            Créer la facture
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Numéro de facture" required>
          <Input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date d'émission">
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Échéance">
            <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </Field>
        </div>
        <Field label="Moyen de paiement attendu">
          <Select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
            {['Carte bancaire', 'Virement', 'Espèces', 'Chèque', 'Prélèvement'].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        </Field>
        <Field label="Mention libre">
          <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Référence bon de commande, mention TVA…" />
        </Field>
        <InfoNote tone="ink">
          Montants repris du contrat : {dh(r.subtotal)} HT + {dh(r.vat)} de TVA = <strong>{dh(r.total)} TTC</strong>.
        </InfoNote>
      </div>
    </Modal>
  )
}

const addDaysISO = (iso, n) => {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  date.setDate(date.getDate() + n)
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}-${`${date.getDate()}`.padStart(2, '0')}`
}
