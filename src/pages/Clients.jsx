/* ------------------------------------------------------------------ *
 * AutoLoc — Clients : fiches, historique de location, encours
 * ------------------------------------------------------------------ */

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BadgeEuro,
  Ban,
  Building2,
  Check,
  Download,
  IdCard,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Receipt,
  ShieldCheck,
  Star,
  Trash2,
  User,
  Users,
} from 'lucide-react'
import {
  Avatar,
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
import {
  CLIENT_TYPES,
  INVOICE_STATUS,
  RESERVATION_STATUS,
  invoiceEffectiveStatus,
  isRevenue,
  revenueOf,
} from '../lib/domain.js'
import { dateFR, daysBetween, downloadFile, eur, eurRound, nf, rentalDays, toCSV, todayISO } from '../lib/utils.js'

export default function Clients({ focusId, onClearFocus, onOpenReservation }) {
  const { data, actions } = useApp()
  const { clientName } = useLookups()

  const [q, setQ] = useState('')
  const [type, setType] = useState('all')
  const [flag, setFlag] = useState('all')
  const [sort, setSort] = useState('revenue')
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

  const enriched = useMemo(
    () =>
      data.clients.map((c) => {
        const own = data.reservations.filter((r) => r.clientId === c.id)
        const done = own.filter((r) => r.status === 'terminee')
        const active = own.filter((r) => ['confirmee', 'en_cours'].includes(r.status))
        const unpaid = own
          .filter((r) => r.paymentStatus === 'impaye' && ['confirmee', 'en_cours', 'terminee'].includes(r.status))
          .reduce((t, r) => t + r.total, 0)
        const invoices = data.invoices.filter((i) => i.clientId === c.id)
        return {
          c,
          revenue: revenueOf(own),
          count: own.length,
          doneCount: done.length,
          activeCount: active.length,
          unpaid,
          lastRental: own.map((r) => r.endDate).sort().at(-1) ?? null,
          invoices,
        }
      }),
    [data],
  )

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let list = enriched.filter(({ c }) => {
      if (type !== 'all' && c.type !== type) return false
      if (flag === 'blacklist' && !c.blacklisted) return false
      if (flag === 'unpaid' && !(enriched.find((e) => e.c.id === c.id)?.unpaid > 0)) return false
      if (flag === 'pro' && c.type !== 'entreprise') return false
      if (flag === 'inactive') {
        const e = enriched.find((x) => x.c.id === c.id)
        if (e?.lastRental && daysBetween(e.lastRental, today) < 180) return false
        if (!e?.lastRental) return true
      }
      if (needle && !`${c.firstName} ${c.lastName} ${c.company} ${c.email} ${c.phone} ${c.city} ${c.licenseNumber}`.toLowerCase().includes(needle))
        return false
      return true
    })

    const dir = sort === 'name' || sort === 'city' ? 1 : -1
    return [...list].sort((a, b) => {
      if (sort === 'name') return clientName(a.c.id).localeCompare(clientName(b.c.id), 'fr')
      if (sort === 'city') return (a.c.city ?? '').localeCompare(b.c.city ?? '', 'fr')
      if (sort === 'count') return (a.count - b.count) * dir
      if (sort === 'unpaid') return (a.unpaid - b.unpaid) * dir
      return (a.revenue - b.revenue) * dir
    })
  }, [enriched, q, type, flag, sort, clientName, today])

  const stats = useMemo(
    () => ({
      total: data.clients.length,
      pro: data.clients.filter((c) => c.type === 'entreprise').length,
      blacklisted: data.clients.filter((c) => c.blacklisted).length,
      unpaid: enriched.reduce((t, e) => t + e.unpaid, 0),
    }),
    [data.clients, enriched],
  )

  const exportCSV = () =>
    downloadFile(
      `autoloc-clients-${today}.csv`,
      toCSV(rows, [
        { label: 'Type', value: ({ c }) => CLIENT_TYPES[c.type]?.label },
        { label: 'Nom', value: ({ c }) => (c.type === 'entreprise' ? c.company : `${c.firstName} ${c.lastName}`) },
        { label: 'Contact', value: ({ c }) => `${c.firstName} ${c.lastName}` },
        { label: 'E-mail', value: ({ c }) => c.email },
        { label: 'Téléphone', value: ({ c }) => c.phone },
        { label: 'Ville', value: ({ c }) => `${c.zip} ${c.city}` },
        { label: 'Permis', value: ({ c }) => c.licenseNumber },
        { label: 'Locations', value: ({ count }) => count },
        { label: 'CA HT', value: ({ revenue }) => revenue.toFixed(2) },
        { label: 'Encours', value: ({ unpaid }) => unpaid.toFixed(2) },
        { label: 'Liste noire', value: ({ c }) => (c.blacklisted ? 'Oui' : 'Non') },
      ]),
    )

  const detail = detailId ? enriched.find((e) => e.c.id === detailId) : null

  return (
    <div className="space-y-4 max-w-[1600px]">
      {/* ============================ Bandeau ============================ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Stat icon={Users} label="Clients au fichier" value={nf(stats.total)} sub={`${stats.pro} comptes professionnels`} tone="ink" />
        <Stat icon={BadgeEuro} label="CA client cumulé" value={eurRound(enriched.reduce((t, e) => t + e.revenue, 0))} sub="Locations honorées" tone="jade" />
        <Stat icon={Receipt} label="Encours client" value={eurRound(stats.unpaid)} sub="Réservations non réglées" tone={stats.unpaid > 0 ? 'amber' : 'jade'} />
        <Stat icon={Ban} label="Liste noire" value={nf(stats.blacklisted)} sub="Dossiers à surveiller" tone={stats.blacklisted ? 'rose' : 'ink'} />
      </div>

      {/* ============================ Filtres ============================ */}
      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-2.5 px-4 py-3.5">
          <SearchInput value={q} onChange={setQ} placeholder="Nom, société, e-mail, permis…" className="w-full sm:w-72" />
          <SegmentedControl
            value={type}
            onChange={setType}
            options={[
              { value: 'all', label: 'Tous' },
              { value: 'particulier', label: 'Particuliers' },
              { value: 'entreprise', label: 'Pros' },
            ]}
          />
          <Select value={flag} onChange={(e) => setFlag(e.target.value)} className="w-auto min-w-44">
            <option value="all">Tous les dossiers</option>
            <option value="unpaid">Avec encours impayé</option>
            <option value="blacklist">Liste noire</option>
            <option value="inactive">Sans location depuis 6 mois</option>
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-auto min-w-44">
            <option value="revenue">Tri : CA décroissant</option>
            <option value="count">Tri : nombre de locations</option>
            <option value="unpaid">Tri : encours</option>
            <option value="name">Tri : nom</option>
            <option value="city">Tri : ville</option>
          </Select>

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
              Nouveau client
            </Button>
          </div>
        </div>
      </Card>

      {/* ============================= Tableau ============================ */}
      <Card padded={false} className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={Users} title="Aucun client" message="Aucune fiche ne correspond aux filtres sélectionnés." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Client</Th>
                <Th>Contact</Th>
                <Th>Localisation</Th>
                <Th>Permis</Th>
                <Th align="center">Locations</Th>
                <Th align="right">CA HT</Th>
                <Th align="right">Encours</Th>
                <Th>Dernière</Th>
                <Th align="right" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ c, revenue, count, unpaid, lastRental }) => {
                const max = rows[0]?.revenue || 1
                return (
                  <Tr key={c.id} onClick={() => setDetailId(c.id)}>
                    <Td>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          first={c.firstName}
                          last={c.lastName}
                          size="sm"
                          square={c.type === 'entreprise'}
                          tone={c.type === 'entreprise' ? 'violet' : 'ink'}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-medium text-ink-800 truncate">
                              {c.type === 'entreprise' ? c.company : `${c.firstName} ${c.lastName}`}
                            </span>
                            {c.blacklisted && <Ban className="size-3.5 text-rose-500 shrink-0" />}
                          </div>
                          <div className="mt-1 max-w-32">
                            <ProgressBar value={revenue / max} tone={c.type === 'entreprise' ? 'violet' : 'signal'} />
                          </div>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <div className="text-[12.5px] text-ink-600">{c.phone}</div>
                      <div className="text-[11.5px] text-ink-400 truncate max-w-45">{c.email}</div>
                    </Td>
                    <Td className="text-[12.5px] text-ink-600">
                      {c.city}
                      <span className="text-ink-300 ml-1.5">{c.zip}</span>
                    </Td>
                    <Td>
                      <span className="font-mono text-[11.5px] text-ink-500">{c.licenseNumber || '—'}</span>
                    </Td>
                    <Td align="center" className="tnum text-ink-700">{count}</Td>
                    <Td align="right" className="tnum font-semibold text-ink-900">{eurRound(revenue)}</Td>
                    <Td align="right">
                      {unpaid > 0 ? (
                        <span className="tnum font-medium text-rose-600">{eurRound(unpaid)}</span>
                      ) : (
                        <span className="text-ink-300">—</span>
                      )}
                    </Td>
                    <Td className="text-[12px] text-ink-500 whitespace-nowrap">
                      {lastRental ? dateFR(lastRental, { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—'}
                    </Td>
                    <Td align="right">
                      <div className="flex justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
                        <IconButton
                          size="sm"
                          icon={c.blacklisted ? ShieldCheck : Ban}
                          label={c.blacklisted ? 'Retirer de la liste noire' : 'Ajouter à la liste noire'}
                          onClick={() => actions.toggleBlacklist(c.id)}
                        />
                        <IconButton
                          size="sm"
                          icon={Pencil}
                          label="Modifier"
                          onClick={() => {
                            setEditing(c)
                            setFormOpen(true)
                          }}
                        />
                        <IconButton size="sm" icon={Trash2} label="Supprimer" onClick={() => setToDelete(c)} />
                      </div>
                    </Td>
                  </Tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Card>

      <ClientForm open={formOpen} onClose={() => setFormOpen(false)} client={editing} />

      {detail && (
        <ClientDetail
          entry={detail}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setEditing(detail.c)
            setFormOpen(true)
            setDetailId(null)
          }}
          onOpenReservation={onOpenReservation}
        />
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => actions.deleteClient(toDelete.id)}
        title="Supprimer la fiche client"
        message={`La fiche de ${toDelete?.firstName} ${toDelete?.lastName} sera supprimée. L'historique des locations reste conservé dans les contrats.`}
        confirmLabel="Supprimer la fiche"
      />
    </div>
  )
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

/* ========================== Fiche client ========================== */

function ClientDetail({ entry, onClose, onEdit, onOpenReservation }) {
  const { data, actions } = useApp()
  const { vehicleName, vehicleById } = useLookups()
  const { c, revenue, count, unpaid, invoices } = entry
  const [tab, setTab] = useState('locations')

  const rentals = data.reservations
    .filter((r) => r.clientId === c.id)
    .sort((a, b) => b.startDate.localeCompare(a.startDate))

  const isPro = c.type === 'entreprise'
  const licenseDays = c.licenseExpiry ? daysBetween(todayISO(), c.licenseExpiry) : null

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={isPro ? Building2 : User}
      title={isPro ? c.company : `${c.firstName} ${c.lastName}`}
      subtitle={isPro ? `Contact : ${c.firstName} ${c.lastName}` : `${c.email} · ${c.phone}`}
      footer={
        <>
          <Button
            variant="ghost"
            icon={c.blacklisted ? ShieldCheck : Ban}
            onClick={() => actions.toggleBlacklist(c.id)}
          >
            {c.blacklisted ? 'Retirer de la liste noire' : 'Mettre en liste noire'}
          </Button>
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
          <Badge tone={CLIENT_TYPES[c.type]?.tone}>{CLIENT_TYPES[c.type]?.label}</Badge>
          {c.blacklisted && (
            <Badge tone="rose" dot>
              Liste noire
            </Badge>
          )}
          {unpaid > 0 && <Badge tone="amber">Encours {eurRound(unpaid)}</Badge>}
          {count >= 5 && (
            <Badge tone="violet">
              <Star className="size-3" /> Client fidèle
            </Badge>
          )}
          <span className="text-[12px] text-ink-400 ml-auto">Client depuis le {dateFR(c.createdAt)}</span>
        </div>

        {c.blacklisted && c.notes && (
          <InfoNote tone="rose" icon={AlertTriangle}>
            {c.notes}
          </InfoNote>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <KPI label="CA généré" value={eurRound(revenue)} sub={`${count} location${count > 1 ? 's' : ''}`} />
          <KPI label="Encours" value={unpaid > 0 ? eurRound(unpaid) : '—'} sub={unpaid > 0 ? 'À recouvrer' : 'Compte à jour'} tone={unpaid > 0 ? 'rose' : undefined} />
          <KPI label="Panier moyen" value={count ? eurRound(revenue / count) : '—'} sub="Par contrat" />
          <KPI label="Dernière location" value={rentals[0] ? dateFR(rentals[0].endDate, { day: '2-digit', month: 'short', year: '2-digit' }) : '—'} sub={rentals[0] ? rentals[0].ref : 'Aucune'} />
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <SpecCard icon={Phone} title="Coordonnées">
            <SpecRow label="Téléphone" value={c.phone || '—'} />
            <SpecRow label="E-mail" value={c.email || '—'} />
            <SpecRow label="Adresse" value={c.address || '—'} />
            <SpecRow label="Ville" value={`${c.zip ?? ''} ${c.city ?? ''}`.trim() || '—'} />
          </SpecCard>
          <SpecCard icon={IdCard} title="Permis de conduire">
            <SpecRow label="Numéro" value={c.licenseNumber || '—'} />
            <SpecRow label="Délivré le" value={c.licenseIssued ? dateFR(c.licenseIssued) : '—'} />
            <SpecRow
              label="Expire le"
              value={c.licenseExpiry ? dateFR(c.licenseExpiry) : '—'}
              tone={licenseDays != null && licenseDays < 60 ? 'rose' : undefined}
            />
            {licenseDays != null && licenseDays < 60 && (
              <p className="text-[11.5px] text-rose-600 mt-1">
                {licenseDays < 0 ? 'Permis expiré' : `Expire dans ${licenseDays} jours`}
              </p>
            )}
          </SpecCard>
          <SpecCard icon={MapPin} title="Identité & facturation">
            <SpecRow label="Pièce d'identité" value={c.idNumber || '—'} />
            <SpecRow label="Date de naissance" value={c.birthDate ? dateFR(c.birthDate) : '—'} />
            {isPro && <SpecRow label="TVA intracom." value={c.company_vat || '—'} />}
          </SpecCard>
        </div>

        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'locations', label: 'Locations', icon: Receipt, count: rentals.length },
            { value: 'factures', label: 'Factures', icon: Receipt, count: invoices.length },
          ]}
        />

        {tab === 'locations' && (
          <div className="rounded-xl border border-line overflow-hidden">
            {rentals.length === 0 ? (
              <p className="px-4 py-8 text-center text-[12.5px] text-ink-400">Aucune location enregistrée.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Référence</Th>
                    <Th>Véhicule</Th>
                    <Th>Période</Th>
                    <Th align="center">Jours</Th>
                    <Th align="right">TTC</Th>
                    <Th>Statut</Th>
                  </tr>
                </thead>
                <tbody>
                  {rentals.slice(0, 25).map((r) => (
                    <Tr key={r.id} onClick={() => { onOpenReservation?.(r.id); onClose() }}>
                      <Td className="font-mono text-[11.5px] text-ink-600">{r.ref}</Td>
                      <Td className="text-[12.5px] text-ink-700">
                        <span className="font-mono text-[11px] text-ink-500 mr-1.5">{vehicleById[r.vehicleId]?.plate}</span>
                        {vehicleName(r.vehicleId)}
                      </Td>
                      <Td className="text-[12px] text-ink-500 whitespace-nowrap">
                        {dateFR(r.startDate, { day: '2-digit', month: '2-digit', year: '2-digit' })} →{' '}
                        {dateFR(r.endDate, { day: '2-digit', month: '2-digit', year: '2-digit' })}
                      </Td>
                      <Td align="center" className="tnum text-ink-600">{rentalDays(r.startDate, r.endDate)}</Td>
                      <Td align="right" className="tnum font-medium text-ink-900">{eurRound(r.total)}</Td>
                      <Td>
                        <StatusBadge status={r.status} table={RESERVATION_STATUS} size="sm" />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>
        )}

        {tab === 'factures' && (
          <div className="rounded-xl border border-line overflow-hidden">
            {invoices.length === 0 ? (
              <p className="px-4 py-8 text-center text-[12.5px] text-ink-400">Aucune facture émise pour ce client.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Numéro</Th>
                    <Th>Émise le</Th>
                    <Th>Échéance</Th>
                    <Th align="right">HT</Th>
                    <Th align="right">TTC</Th>
                    <Th>Statut</Th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((i) => {
                    const st = invoiceEffectiveStatus(i)
                    return (
                      <Tr key={i.id}>
                        <Td className="font-mono text-[11.5px] text-ink-700">{i.number}</Td>
                        <Td className="text-[12px] text-ink-500">{dateFR(i.date)}</Td>
                        <Td className="text-[12px] text-ink-500">{dateFR(i.dueDate)}</Td>
                        <Td align="right" className="tnum text-ink-600">{eurRound(i.subtotal)}</Td>
                        <Td align="right" className="tnum font-medium text-ink-900">{eurRound(i.total)}</Td>
                        <Td>
                          <StatusBadge status={st} table={INVOICE_STATUS} size="sm" />
                        </Td>
                      </Tr>
                    )
                  })}
                </tbody>
              </Table>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}

function KPI({ label, value, sub, tone }) {
  return (
    <div>
      <div className="text-[11px] font-medium uppercase tracking-wider text-ink-400">{label}</div>
      <div className={`font-display text-lg font-bold tnum mt-0.5 ${tone === 'rose' ? 'text-rose-600' : 'text-ink-900'}`}>{value}</div>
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
      <span className="text-ink-400 shrink-0">{label}</span>
      <span className={`font-medium truncate ${tone === 'rose' ? 'text-rose-600' : 'text-ink-800'}`}>{value}</span>
    </div>
  )
}

/* ========================= Formulaire client ========================= */

const emptyClient = () => ({
  type: 'particulier',
  firstName: '',
  lastName: '',
  company: '',
  email: '',
  phone: '',
  address: '',
  zip: '',
  city: '',
  licenseNumber: '',
  licenseIssued: '',
  licenseExpiry: '',
  idNumber: '',
  birthDate: '',
  company_vat: '',
  blacklisted: false,
  notes: '',
  tags: [],
})

function ClientForm({ open, onClose, client }) {
  const { data, actions } = useApp()
  const [form, setForm] = useState(emptyClient)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm(client ? { ...emptyClient(), ...client } : emptyClient())
  }, [open, client])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const isPro = form.type === 'entreprise'

  const submit = () => {
    const e = {}
    if (isPro && !form.company.trim()) e.company = 'Raison sociale requise'
    if (!isPro && !form.lastName.trim()) e.lastName = 'Nom requis'
    if (!form.email.trim()) e.email = 'E-mail requis'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Adresse e-mail invalide'
    if (!form.phone.trim()) e.phone = 'Téléphone requis'
    setErrors(e)
    if (Object.keys(e).length) return

    const payload = {
      ...form,
      firstName: form.firstName.trim() || (isPro ? form.company.trim() : ''),
      company: isPro ? form.company.trim() : '',
      email: form.email.trim(),
    }

    if (client) actions.updateClient(client.id, payload)
    else actions.addClient({ ...payload, createdAt: todayISO() })
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={isPro ? Building2 : User}
      title={client ? 'Modifier la fiche client' : 'Nouveau client'}
      subtitle="Identité, coordonnées et vérification du permis de conduire"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" icon={Check} onClick={submit}>
            {client ? 'Enregistrer' : 'Créer la fiche'}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <section>
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600 mb-3">Type de client</h3>
          <SegmentedControl
            value={form.type}
            onChange={(v) => set({ type: v })}
            options={[
              { value: 'particulier', label: 'Particulier' },
              { value: 'entreprise', label: 'Professionnel' },
            ]}
          />
        </section>

        <section>
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600 mb-3">Identité</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {isPro && (
              <Field label="Raison sociale" required error={errors.company} className="sm:col-span-2">
                <Input value={form.company} onChange={(e) => set({ company: e.target.value })} placeholder="Transports Delaunay SARL" />
              </Field>
            )}
            <Field label="Prénom">
              <Input value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} />
            </Field>
            <Field label={isPro ? 'Nom du contact' : 'Nom'} required={!isPro} error={errors.lastName}>
              <Input value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} />
            </Field>
            <Field label="Date de naissance">
              <Input type="date" value={form.birthDate} onChange={(e) => set({ birthDate: e.target.value })} />
            </Field>
            <Field label="Pièce d'identité (n°)">
              <Input value={form.idNumber} onChange={(e) => set({ idNumber: e.target.value })} placeholder="CNI / Passeport" />
            </Field>
            {isPro && (
              <Field label="TVA intracommunautaire">
                <Input value={form.company_vat} onChange={(e) => set({ company_vat: e.target.value })} placeholder="FR 00 000000000" />
              </Field>
            )}
          </div>
        </section>

        <section>
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600 mb-3">Coordonnées</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="E-mail" required error={errors.email}>
              <Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} className={errors.email ? 'border-rose-400' : ''} />
            </Field>
            <Field label="Téléphone" required error={errors.phone}>
              <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="06 12 34 56 78" className={errors.phone ? 'border-rose-400' : ''} />
            </Field>
            <Field label="Adresse" className="sm:col-span-2">
              <Input value={form.address} onChange={(e) => set({ address: e.target.value })} placeholder="12 rue des Oliviers" />
            </Field>
            <Field label="Code postal">
              <Input value={form.zip} onChange={(e) => set({ zip: e.target.value })} placeholder="13100" />
            </Field>
            <Field label="Ville">
              <Input value={form.city} onChange={(e) => set({ city: e.target.value })} placeholder="Aix-en-Provence" />
            </Field>
          </div>
        </section>

        <section>
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-600 mb-3">Permis de conduire</h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Numéro de permis">
              <Input value={form.licenseNumber} onChange={(e) => set({ licenseNumber: e.target.value })} className="font-mono" />
            </Field>
            <Field label="Date de délivrance">
              <Input type="date" value={form.licenseIssued} onChange={(e) => set({ licenseIssued: e.target.value })} />
            </Field>
            <Field label="Date d'expiration" hint="Alerte 60 jours avant échéance">
              <Input type="date" value={form.licenseExpiry} onChange={(e) => set({ licenseExpiry: e.target.value })} />
            </Field>
          </div>
        </section>

        <section>
          <Field label="Notes internes">
            <Textarea
              rows={2}
              value={form.notes}
              onChange={(e) => set({ notes: e.target.value })}
              placeholder="Historique de litige, préférences, remarques…"
            />
          </Field>
          <div className="mt-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.blacklisted}
                onChange={(e) => set({ blacklisted: e.target.checked })}
                className="mt-0.5 accent-rose-500 size-4"
              />
              <span>
                <span className="text-[13.5px] text-ink-800 block">Placer en liste noire</span>
                <span className="text-[12px] text-ink-400">
                  Un avertissement s'affichera lors de la création d'une réservation pour ce client.
                </span>
              </span>
            </label>
          </div>
        </section>
      </div>
    </Modal>
  )
}
