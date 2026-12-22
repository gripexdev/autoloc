/* ------------------------------------------------------------------ *
 * AutoLoc — Facturation : factures, règlements et relances
 * ------------------------------------------------------------------ */

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BadgeEuro,
  Ban,
  Check,
  CircleDollarSign,
  Download,
  Eye,
  FileText,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Send,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  InfoNote,
  Input,
  Modal,
  SearchInput,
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
import {
  INVOICE_STATUS,
  OPTIONS,
  RESERVATION_STATUS,
  invoiceEffectiveStatus,
  nextInvoiceNumber,
} from '../lib/domain.js'
import { addDays, dateFR, downloadFile, dh, dhRound, nf, rentalDays, toCSV, todayISO } from '../lib/utils.js'

const TABS = [
  { value: 'all', label: 'Toutes' },
  { value: 'brouillon', label: 'Brouillons' },
  { value: 'envoyee', label: 'Envoyées' },
  { value: 'payee', label: 'Payées' },
  { value: 'en_retard', label: 'En retard' },
]

export default function Invoices({ focusId, onClearFocus }) {
  const { data, actions, toast } = useApp()
  const { clientName, clientById } = useLookups()

  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [previewId, setPreviewId] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  const today = todayISO()

  useEffect(() => {
    if (focusId) {
      setPreviewId(focusId)
      onClearFocus?.()
    }
  }, [focusId, onClearFocus])

  const enriched = useMemo(
    () =>
      data.invoices.map((i) => ({
        i,
        effective: invoiceEffectiveStatus(i),
        client: clientById[i.clientId],
        reservation: data.reservations.find((r) => r.id === i.reservationId) ?? null,
        overdueDays: i.status !== 'payee' && i.dueDate < today ? Math.abs(daysBetweenISO(i.dueDate, today)) : 0,
      })),
    [data.invoices, data.reservations, clientById, today],
  )

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return enriched
      .filter((e) => tab === 'all' || e.effective === tab)
      .filter(
        (e) =>
          !needle ||
          e.i.number.toLowerCase().includes(needle) ||
          clientName(e.i.clientId).toLowerCase().includes(needle) ||
          (e.reservation?.ref ?? '').toLowerCase().includes(needle),
      )
      .sort((a, b) => b.i.date.localeCompare(a.i.date))
  }, [enriched, tab, q, clientName])

  const counts = useMemo(() => {
    const c = { all: enriched.length }
    Object.keys(INVOICE_STATUS).forEach((k) => {
      c[k] = enriched.filter((e) => e.effective === k).length
    })
    return c
  }, [enriched])

  const stats = useMemo(() => {
    const sum = (fn) => enriched.filter(fn).reduce((t, e) => t + e.i.total, 0)
    const paid = sum((e) => e.effective === 'payee')
    const pending = sum((e) => ['envoyee', 'brouillon'].includes(e.effective))
    const late = sum((e) => e.effective === 'en_retard')
    const billed = enriched.reduce((t, e) => t + e.i.total, 0)
    const thisMonth = enriched
      .filter((e) => e.i.date.slice(0, 7) === today.slice(0, 7))
      .reduce((t, e) => t + e.i.total, 0)
    return { paid, pending, late, billed, thisMonth, rate: billed ? paid / billed : 0 }
  }, [enriched, today])

  const exportCSV = () =>
    downloadFile(
      `autoloc-factures-${today}.csv`,
      toCSV(rows, [
        { label: 'Numéro', value: ({ i }) => i.number },
        { label: 'Client', value: ({ i }) => clientName(i.clientId) },
        { label: 'Contrat', value: ({ reservation }) => reservation?.ref ?? '' },
        { label: 'Émise le', value: ({ i }) => i.date },
        { label: 'Échéance', value: ({ i }) => i.dueDate },
        { label: 'HT', value: ({ i }) => i.subtotal.toFixed(2) },
        { label: 'TVA', value: ({ i }) => i.vat.toFixed(2) },
        { label: 'TTC', value: ({ i }) => i.total.toFixed(2) },
        { label: 'Statut', value: ({ effective }) => INVOICE_STATUS[effective]?.label },
        { label: 'Réglée le', value: ({ i }) => i.paidAt ?? '' },
        { label: 'Moyen', value: ({ i }) => i.method },
      ]),
    )

  const markPaid = (inv) => {
    actions.updateInvoice(inv.id, { status: 'payee', paidAt: today })
    toast(`Facture ${inv.number} marquée comme payée`)
  }

  const reminder = (inv) => {
    const c = clientById[inv.clientId]
    toast(`Relance envoyée à ${c?.email ?? 'client'} pour ${inv.number}`)
  }

  const preview = previewId ? enriched.find((e) => e.i.id === previewId) : null

  return (
    <div className="space-y-4 max-w-[1600px]">
      {/* ============================ Bandeau ============================ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Stat icon={BadgeEuro} label="Facturé (cumul)" value={dhRound(stats.billed)} sub={`${dhRound(stats.thisMonth)} ce mois-ci`} tone="ink" />
        <Stat icon={Check} label="Encaissé" value={dhRound(stats.paid)} sub={`${Math.round(stats.rate * 100)} % du facturé`} tone="jade" />
        <Stat icon={CircleDollarSign} label="En attente de règlement" value={dhRound(stats.pending)} sub={`${counts.envoyee ?? 0} facture(s) envoyée(s)`} tone="amber" />
        <Stat icon={AlertTriangle} label="Impayés échus" value={dhRound(stats.late)} sub={`${counts.en_retard ?? 0} facture(s) en retard`} tone={stats.late ? 'rose' : 'jade'} />
      </div>

      {stats.late > 0 && (
        <InfoNote tone="rose" icon={AlertTriangle}>
          <strong>{dhRound(stats.late)} d'impayés échus.</strong> Pensez à relancer les clients professionnels au-delà
          de 30 jours d'échéance — la relance est disponible directement dans la colonne d'actions.
        </InfoNote>
      )}

      {/* ============================ Filtres ============================ */}
      <Card padded={false}>
        <div className="px-4 pt-1">
          <Tabs tabs={TABS.map((t) => ({ ...t, count: counts[t.value] }))} value={tab} onChange={setTab} />
        </div>
        <div className="flex flex-wrap items-center gap-2.5 px-4 py-3.5">
          <SearchInput value={q} onChange={setQ} placeholder="Numéro, client, contrat…" className="w-full sm:w-72" />
          <div className="ml-auto flex items-center gap-2">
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
              Nouvelle facture
            </Button>
          </div>
        </div>
      </Card>

      {/* ============================= Tableau ============================ */}
      <Card padded={false} className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={Receipt} title="Aucune facture" message="Aucune facture ne correspond à ce filtre." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Numéro</Th>
                <Th>Client</Th>
                <Th>Contrat</Th>
                <Th>Émise le</Th>
                <Th>Échéance</Th>
                <Th align="right">HT</Th>
                <Th align="right">TVA</Th>
                <Th align="right">TTC</Th>
                <Th>Statut</Th>
                <Th align="right" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ i, effective, client, reservation, overdueDays }) => (
                <Tr key={i.id} onClick={() => setPreviewId(i.id)}>
                  <Td>
                    <span className="font-mono text-[12px] font-semibold text-ink-800">{i.number}</span>
                  </Td>
                  <Td>
                    <div className="min-w-0">
                      <div className="text-[13px] text-ink-800 truncate max-w-45">{clientName(i.clientId)}</div>
                      {client?.type === 'entreprise' && (
                        <span className="text-[10.5px] text-violet-600 font-medium">Compte pro</span>
                      )}
                    </div>
                  </Td>
                  <Td className="font-mono text-[11.5px] text-ink-500">{reservation?.ref ?? '—'}</Td>
                  <Td className="text-[12px] text-ink-500 whitespace-nowrap">
                    {dateFR(i.date, { day: '2-digit', month: '2-digit', year: '2-digit' })}
                  </Td>
                  <Td>
                    <div className="text-[12px] text-ink-500 whitespace-nowrap">
                      {dateFR(i.dueDate, { day: '2-digit', month: '2-digit', year: '2-digit' })}
                    </div>
                    {overdueDays > 0 && (
                      <div className="text-[10.5px] text-rose-600 font-medium">+{overdueDays} j de retard</div>
                    )}
                  </Td>
                  <Td align="right" className="tnum text-ink-600">{dhRound(i.subtotal)}</Td>
                  <Td align="right" className="tnum text-ink-500">{dhRound(i.vat)}</Td>
                  <Td align="right" className="tnum font-semibold text-ink-900">{dhRound(i.total)}</Td>
                  <Td>
                    <StatusBadge status={effective} table={INVOICE_STATUS} size="sm" />
                  </Td>
                  <Td align="right">
                    <div className="flex justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
                      {i.status !== 'payee' && (
                        <>
                          <IconButton size="sm" icon={Send} label="Relancer le client" onClick={() => reminder(i)} />
                          <IconButton size="sm" icon={Check} label="Marquer payée" onClick={() => markPaid(i)} />
                        </>
                      )}
                      <IconButton size="sm" icon={Eye} label="Aperçu" onClick={() => setPreviewId(i.id)} />
                      <IconButton
                        size="sm"
                        icon={Pencil}
                        label="Modifier"
                        onClick={() => {
                          setEditing(i)
                          setFormOpen(true)
                        }}
                      />
                      <IconButton size="sm" icon={Trash2} label="Supprimer" onClick={() => setToDelete(i)} />
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {preview && (
        <InvoicePreview
          entry={preview}
          onClose={() => setPreviewId(null)}
          onMarkPaid={() => {
            markPaid(preview.i)
            setPreviewId(null)
          }}
        />
      )}

      <InvoiceForm open={formOpen} onClose={() => setFormOpen(false)} invoice={editing} />

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => actions.deleteInvoice(toDelete.id)}
        title="Supprimer la facture"
        message={`La facture ${toDelete?.number} sera définitivement supprimée. Cette action est irréversible.`}
        confirmLabel="Supprimer"
      />
    </div>
  )
}

const daysBetweenISO = (a, b) => {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  return Math.round((new Date(by, bm - 1, bd) - new Date(ay, am - 1, ad)) / 86400000)
}

function Stat({ icon: Icon, label, value, sub, tone }) {
  const tones = {
    signal: 'bg-primary-100 text-primary-600',
    jade: 'bg-success-100 text-success-600',
    amber: 'bg-warning-100 text-warning-600',
    rose: 'bg-danger-100 text-danger-600',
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

/* ========================= Aperçu imprimable ========================= */

function InvoicePreview({ entry, onClose, onMarkPaid }) {
  const { data } = useApp()
  const { vehicleById } = useLookups()
  const { i, effective, client, reservation } = entry
  const agency = data.agency
  const vehicle = reservation ? vehicleById[reservation.vehicleId] : null

  const lines = useMemo(() => {
    if (!reservation) {
      return [{ label: i.notes || 'Prestations de location', qty: 1, unit: i.subtotal, total: i.subtotal }]
    }
    const days = rentalDays(reservation.startDate, reservation.endDate)
    const out = [
      {
        label: `Location ${vehicle ? `${vehicle.brand} ${vehicle.model} (${vehicle.plate})` : ''} du ${dateFR(reservation.startDate)} au ${dateFR(reservation.endDate)}`,
        qty: days,
        unit: vehicle?.dailyRate ?? reservation.dailyRate,
        total: reservation.base,
      },
    ]
    if (reservation.discount > 0) {
      out.push({
        label: `Remise longue durée (−${Math.round(reservation.discountRate * 100)} %)`,
        qty: 1,
        unit: -reservation.discount,
        total: -reservation.discount,
      })
    }
    ;(reservation.optionIds ?? []).forEach((id) => {
      const o = OPTIONS.find((x) => x.id === id)
      if (!o) return
      out.push({
        label: o.label,
        qty: o.once ? 1 : days,
        unit: o.price,
        total: o.once ? o.price : o.price * days,
      })
    })
    return out
  }, [reservation, vehicle, i])

  const isPro = client?.type === 'entreprise'

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={FileText}
      title={`Facture ${i.number}`}
      subtitle={`${clientNameSafe(client)} · ${dh(i.total)} TTC`}
      footer={
        <>
          {i.status !== 'payee' && (
            <Button variant="ghost" icon={Check} onClick={onMarkPaid} className="mr-auto">
              Marquer comme payée
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Fermer
          </Button>
          <Button variant="primary" icon={Printer} onClick={() => window.print()}>
            Imprimer / PDF
          </Button>
        </>
      }
    >
      {/* Zone imprimée */}
      <div className="print-area bg-white">
        <div className="flex items-start justify-between gap-6 pb-6 border-b-2 border-ink-900">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-[10px] bg-signal-500">
                <Receipt className="size-4.5 text-white" />
              </span>
              <div>
                <div className="font-display text-lg font-bold text-ink-900 leading-none">{agency.name}</div>
                <div className="text-[11px] text-ink-500 mt-0.5">{agency.tagline}</div>
              </div>
            </div>
            <div className="mt-4 text-[11.5px] text-ink-600 leading-relaxed">
              {agency.legalName}
              <br />
              {agency.address}
              <br />
              {agency.zip} {agency.city}
              <br />
              Tél. {agency.phone} · {agency.email}
              <br />
              SIRET {agency.siret} · TVA {agency.tvaNumber}
            </div>
          </div>

          <div className="text-right">
            <h2 className="font-display text-2xl font-bold text-ink-900 uppercase tracking-tight">Facture</h2>
            <div className="font-mono text-[13px] font-semibold text-ink-700 mt-1">{i.number}</div>
            <div className="mt-4 text-[11.5px] text-ink-600 leading-relaxed">
              Date d'émission : <strong>{dateFR(i.date)}</strong>
              <br />
              Échéance : <strong>{dateFR(i.dueDate)}</strong>
              <br />
              Règlement : {i.method || '—'}
            </div>
            <div className="mt-3">
              <StatusBadge status={effective} table={INVOICE_STATUS} size="sm" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 py-6">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400 mb-2">Facturé à</div>
            <div className="text-[13px] text-ink-800 leading-relaxed">
              <strong>{isPro ? client?.company : `${client?.firstName} ${client?.lastName}`}</strong>
              {isPro && (
                <>
                  <br />À l'attention de {client?.firstName} {client?.lastName}
                </>
              )}
              <br />
              {client?.address}
              <br />
              {client?.zip} {client?.city}
              {isPro && client?.company_vat && (
                <>
                  <br />
                  TVA intracom. {client.company_vat}
                </>
              )}
            </div>
          </div>
          {reservation && (
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400 mb-2">
                Contrat de location
              </div>
              <div className="text-[13px] text-ink-800 leading-relaxed">
                Référence <strong>{reservation.ref}</strong>
                <br />
                {vehicle ? `${vehicle.brand} ${vehicle.model}` : '—'}
                {vehicle && (
                  <>
                    {' '}
                    <span className="font-mono text-[11.5px]">{vehicle.plate}</span>
                  </>
                )}
                <br />
                Du {dateFR(reservation.startDate)} au {dateFR(reservation.endDate)}
                <br />
                Départ {reservation.pickupBranch} · Retour {reservation.returnBranch}
                <br />
                Forfait {nf(vehicle?.kmIncluded ?? 0)} km/jour
              </div>
            </div>
          )}
        </div>

        {/* Lignes */}
        <table className="w-full text-[12.5px] border-collapse">
          <thead>
            <tr className="bg-ink-950 text-white">
              <th className="text-left px-3 py-2 font-semibold">Désignation</th>
              <th className="text-right px-3 py-2 font-semibold w-16">Qté</th>
              <th className="text-right px-3 py-2 font-semibold w-24">P.U. HT</th>
              <th className="text-right px-3 py-2 font-semibold w-28">Total HT</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, idx) => (
              <tr key={idx} className="border-b border-line">
                <td className="px-3 py-2.5 text-ink-800">{l.label}</td>
                <td className="px-3 py-2.5 text-right tnum text-ink-600">{l.qty}</td>
                <td className="px-3 py-2.5 text-right tnum text-ink-600">{dh(l.unit)}</td>
                <td className="px-3 py-2.5 text-right tnum font-medium text-ink-900">{dh(l.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totaux */}
        <div className="flex justify-end mt-5">
          <div className="w-72 space-y-1.5 text-[13px]">
            <div className="flex justify-between">
              <span className="text-ink-500">Total HT</span>
              <span className="tnum font-medium text-ink-900">{dh(i.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-500">TVA 20 %</span>
              <span className="tnum text-ink-700">{dh(i.vat)}</span>
            </div>
            <div className="flex justify-between pt-2.5 mt-1 border-t-2 border-ink-900">
              <span className="font-semibold text-ink-900">Total TTC</span>
              <span className="tnum font-display text-lg font-bold text-ink-900">{dh(i.total)}</span>
            </div>
          </div>
        </div>

        {reservation && (
          <div className="mt-6 pt-4 border-t border-line text-[11.5px] text-ink-500 leading-relaxed">
            <strong className="text-ink-700">Caution :</strong> {dh(reservation.deposit)} (empreinte bancaire,
            non encaissée sauf dommages constatés au retour).
            <br />
            <strong className="text-ink-700">Kilométrage :</strong> forfait de {nf((vehicle?.kmIncluded ?? 0) * rentalDays(reservation.startDate, reservation.endDate))} km,
            puis {dh(vehicle?.extraKmRate ?? 0)} par kilomètre supplémentaire.
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-line grid grid-cols-2 gap-6 text-[11px] text-ink-500 leading-relaxed">
          <div>
            <strong className="text-ink-700 block mb-1">Conditions de règlement</strong>
            Paiement à réception de facture. Pénalités de retard : 3 × le taux d'intérêt légal. Indemnité forfaitaire
            pour frais de recouvrement : 40 DH.
            {isPro && <><br />TVA acquittée sur les encaissements.</>}
          </div>
          <div>
            <strong className="text-ink-700 block mb-1">Coordonnées bancaires</strong>
            IBAN {agency.iban}
            <br />
            BIC {agency.bic}
            <br />
            {agency.rcs} · Capital {agency.capital}
          </div>
        </div>

        <p className="mt-5 text-center text-[10.5px] text-ink-400">
          {agency.legalName} — {agency.openingHours} — Merci de votre confiance.
        </p>
      </div>
    </Modal>
  )
}

function clientNameSafe(c) {
  if (!c) return 'Client supprimé'
  return c.type === 'entreprise' ? c.company : `${c.firstName} ${c.lastName}`
}

/* ========================= Formulaire facture ========================= */

const emptyInvoice = () => ({
  number: '',
  reservationId: '',
  clientId: '',
  date: todayISO(),
  dueDate: todayISO(),
  subtotal: 0,
  vat: 0,
  total: 0,
  status: 'brouillon',
  paidAt: null,
  method: 'Carte bancaire',
  notes: '',
})

function InvoiceForm({ open, onClose, invoice }) {
  const { data, actions } = useApp()
  const { clientName } = useLookups()
  const [form, setForm] = useState(emptyInvoice)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm(
      invoice
        ? { ...emptyInvoice(), ...invoice }
        : { ...emptyInvoice(), number: nextInvoiceNumber(data.invoices), dueDate: addDays(todayISO(), 30) },
    )
  }, [open, invoice, data.invoices])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const isPro = data.clients.find((c) => c.id === form.clientId)?.type === 'entreprise'

  const pickReservation = (id) => {
    const r = data.reservations.find((x) => x.id === id)
    if (!r) return set({ reservationId: '' })
    set({
      reservationId: id,
      clientId: r.clientId,
      subtotal: r.subtotal,
      vat: r.vat,
      total: r.total,
      dueDate: addDays(todayISO(), isPro ? 30 : 0),
    })
  }

  const setSubtotal = (v) => {
    const ht = Number(v) || 0
    set({ subtotal: ht, vat: Math.round(ht * 0.2 * 100) / 100, total: Math.round(ht * 1.2 * 100) / 100 })
  }

  const submit = () => {
    const e = {}
    if (!form.number.trim()) e.number = 'Numéro requis'
    if (!form.clientId) e.clientId = 'Sélectionnez un client'
    if (!(form.subtotal > 0)) e.subtotal = 'Montant HT invalide'
    setErrors(e)
    if (Object.keys(e).length) return

    const payload = {
      ...form,
      subtotal: Number(form.subtotal),
      vat: Number(form.vat),
      total: Number(form.total),
      dueDate: form.dueDate || todayISO(),
    }

    if (invoice) actions.updateInvoice(invoice.id, payload)
    else actions.addInvoice(payload)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      icon={Receipt}
      title={invoice ? `Modifier ${invoice.number}` : 'Nouvelle facture'}
      subtitle="Facture liée à un contrat ou facturation libre"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" icon={Check} onClick={submit}>
            {invoice ? 'Enregistrer' : 'Créer la facture'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Numéro de facture" required error={errors.number}>
            <Input value={form.number} onChange={(e) => set({ number: e.target.value })} className="font-mono" />
          </Field>
          <Field label="Statut">
            <Select value={form.status} onChange={(e) => set({ status: e.target.value })}>
              {Object.entries(INVOICE_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Contrat de location associé" hint="Renseigne automatiquement le client et les montants">
          <Select value={form.reservationId} onChange={(e) => pickReservation(e.target.value)}>
            <option value="">— Facture libre (sans contrat) —</option>
            {data.reservations
              .filter((r) => ['terminee', 'en_cours'].includes(r.status))
              .slice(0, 120)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.ref} — {clientName(r.clientId)} — {dh(r.total)}
                </option>
              ))}
          </Select>
        </Field>

        <Field label="Client" required error={errors.clientId}>
          <Select value={form.clientId} onChange={(e) => set({ clientId: e.target.value })}>
            <option value="">— Sélectionner —</option>
            {data.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.type === 'entreprise' ? c.company : `${c.firstName} ${c.lastName}`}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Date d'émission">
            <Input type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label="Échéance">
            <Input type="date" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
          </Field>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Montant HT (DH)" required error={errors.subtotal}>
            <Input type="number" step="0.01" value={form.subtotal} onChange={(e) => setSubtotal(e.target.value)} />
          </Field>
          <Field label="TVA (DH)">
            <Input type="number" step="0.01" value={form.vat} onChange={(e) => set({ vat: e.target.value, total: (Number(form.subtotal) + Number(e.target.value)).toFixed(2) })} />
          </Field>
          <Field label="Total TTC (DH)">
            <Input value={form.total} disabled />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Moyen de paiement">
            <Select value={form.method} onChange={(e) => set({ method: e.target.value })}>
              {['Carte bancaire', 'Virement', 'Espèces', 'Chèque', 'Prélèvement'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </Field>
          <Field label="Date de règlement">
            <Input type="date" value={form.paidAt ?? ''} onChange={(e) => set({ paidAt: e.target.value || null, status: e.target.value ? 'payee' : form.status })} />
          </Field>
        </div>

        <Field label="Mention / objet">
          <Textarea rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Objet de la facture, référence bon de commande…" />
        </Field>
      </div>
    </Modal>
  )
}
