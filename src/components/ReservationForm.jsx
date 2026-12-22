/* ------------------------------------------------------------------ *
 * AutoLoc — formulaire de réservation (création & modification)
 * Vérifie la disponibilité de la flotte en temps réel et calcule
 * le devis au fil de la saisie.
 * ------------------------------------------------------------------ */

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Car,
  Check,
  Fuel,
  Info,
  MapPin,
  Plus,
  Sparkles,
  TicketCheck,
  User,
  UserPlus,
} from 'lucide-react'
import {
  Badge,
  Button,
  Checkbox,
  Field,
  InfoNote,
  Input,
  Modal,
  Select,
  Textarea,
} from './ui.jsx'
import { useApp, useLookups } from '../store/AppStore.jsx'
import {
  AGENCY_NAMES,
  OPTIONS,
  PAYMENT_STATUS,
  RESERVATION_STATUS,
  computeQuote,
  isVehicleAvailable,
  nextReservationRef,
  vehicleAlerts,
} from '../lib/domain.js'
import { addDays, eur, rentalDays, todayISO, uid } from '../lib/utils.js'

const defaultForm = () => ({
  clientId: '',
  vehicleId: '',
  startDate: todayISO(),
  endDate: addDays(todayISO(), 3),
  startTime: '09:00',
  endTime: '09:00',
  pickupBranch: AGENCY_NAMES[0],
  returnBranch: AGENCY_NAMES[0],
  optionIds: [],
  estimatedKm: '',
  status: 'confirmee',
  paymentStatus: 'impaye',
  notes: '',
})

export default function ReservationForm({ open, onClose, reservation = null, presetVehicleId = '', presetDates = null }) {
  const { data, actions } = useApp()
  const { clientName } = useLookups()
  const [form, setForm] = useState(defaultForm)
  const [errors, setErrors] = useState({})
  const [clientQuery, setClientQuery] = useState('')
  const [onlyAvailable, setOnlyAvailable] = useState(true)
  const [creatingClient, setCreatingClient] = useState(false)

  const isEdit = !!reservation

  /* ----------------------- Initialisation ----------------------- */
  useEffect(() => {
    if (!open) return
    setErrors({})
    setClientQuery('')
    setCreatingClient(false)
    if (reservation) {
      setForm({
        clientId: reservation.clientId,
        vehicleId: reservation.vehicleId,
        startDate: reservation.startDate,
        endDate: reservation.endDate,
        startTime: reservation.startTime ?? '09:00',
        endTime: reservation.endTime ?? '09:00',
        pickupBranch: reservation.pickupBranch ?? AGENCY_NAMES[0],
        returnBranch: reservation.returnBranch ?? AGENCY_NAMES[0],
        optionIds: reservation.optionIds ?? [],
        estimatedKm: '',
        status: reservation.status,
        paymentStatus: reservation.paymentStatus,
        notes: reservation.notes ?? '',
      })
    } else {
      setForm({
        ...defaultForm(),
        vehicleId: presetVehicleId,
        ...(presetDates ?? {}),
      })
    }
  }, [open, reservation, presetVehicleId, presetDates])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  /* -------------------------- Données --------------------------- */
  const vehicle = data.vehicles.find((v) => v.id === form.vehicleId) ?? null

  const clientOptions = useMemo(() => {
    const q = clientQuery.trim().toLowerCase()
    const list = [...data.clients].sort((a, b) => clientName(a.id).localeCompare(clientName(b.id), 'fr'))
    if (!q) return list.slice(0, 200)
    return list.filter((c) =>
      `${c.firstName} ${c.lastName} ${c.company} ${c.email} ${c.phone}`.toLowerCase().includes(q),
    )
  }, [data.clients, clientQuery, clientName])

  const vehicleRows = useMemo(() => {
    const valid = form.startDate && form.endDate && form.endDate >= form.startDate
    return data.vehicles
      .map((v) => ({
        vehicle: v,
        available: valid ? isVehicleAvailable(v.id, form.startDate, form.endDate, data.reservations, reservation?.id) : false,
        offFleet: v.status === 'hors_service' || v.status === 'entretien',
        alerts: vehicleAlerts(v),
      }))
      .sort((a, b) => {
        if (a.available !== b.available) return a.available ? -1 : 1
        return b.vehicle.dailyRate - a.vehicle.dailyRate
      })
  }, [data.vehicles, data.reservations, form.startDate, form.endDate, reservation?.id])

  const shownVehicles = onlyAvailable ? vehicleRows.filter((r) => r.available) : vehicleRows

  /* --------------------------- Devis ---------------------------- */
  const quote = useMemo(() => {
    if (!vehicle) return null
    return computeQuote({
      dailyRate: vehicle.dailyRate,
      startDate: form.startDate,
      endDate: form.endDate,
      optionIds: form.optionIds,
      kmIncluded: vehicle.kmIncluded,
      extraKmRate: vehicle.extraKmRate,
      estimatedKm: form.estimatedKm === '' ? null : Number(form.estimatedKm),
    })
  }, [vehicle, form.startDate, form.endDate, form.optionIds, form.estimatedKm])

  /* ------------------------ Validation -------------------------- */
  const validate = () => {
    const e = {}
    if (!form.clientId) e.clientId = 'Sélectionnez un client'
    if (!form.vehicleId) e.vehicleId = 'Sélectionnez un véhicule'
    if (!form.startDate) e.startDate = 'Date de départ requise'
    if (!form.endDate) e.endDate = 'Date de retour requise'
    if (form.startDate && form.endDate && form.endDate < form.startDate)
      e.endDate = 'Le retour doit suivre le départ'
    if (
      form.vehicleId &&
      form.startDate &&
      form.endDate &&
      !isVehicleAvailable(form.vehicleId, form.startDate, form.endDate, data.reservations, reservation?.id)
    )
      e.vehicleId = 'Ce véhicule est déjà réservé sur cette période'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = () => {
    if (!validate()) return

    const payload = {
      clientId: form.clientId,
      vehicleId: form.vehicleId,
      startDate: form.startDate,
      endDate: form.endDate,
      startTime: form.startTime,
      endTime: form.endTime,
      pickupBranch: form.pickupBranch,
      returnBranch: form.returnBranch,
      optionIds: form.optionIds,
      status: form.status,
      paymentStatus: form.paymentStatus,
      notes: form.notes,
      ...quote,
    }

    if (isEdit) {
      actions.updateReservation(reservation.id, payload)
    } else {
      actions.addReservation({
        ...payload,
        id: uid('res'),
        ref: nextReservationRef(data.reservations),
        createdAt: todayISO(),
        checkout: null,
        checkin: null,
      })
    }
    onClose()
  }

  const toggleOption = (id) =>
    set({ optionIds: form.optionIds.includes(id) ? form.optionIds.filter((x) => x !== id) : [...form.optionIds, id] })

  const conflictPreview = useMemo(() => {
    if (!form.vehicleId) return null
    const clash = data.reservations.find(
      (r) =>
        r.vehicleId === form.vehicleId &&
        r.id !== reservation?.id &&
        ['confirmee', 'en_cours', 'terminee'].includes(r.status) &&
        form.startDate < r.endDate &&
        r.startDate < form.endDate,
    )
    return clash ?? null
  }, [data.reservations, form.vehicleId, form.startDate, form.endDate, reservation?.id])

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={TicketCheck}
      size="xl"
      title={isEdit ? `Modifier ${reservation.ref}` : 'Nouvelle réservation'}
      subtitle={isEdit ? 'Mettez à jour le contrat de location' : 'Contrat de location — devis calculé automatiquement'}
      footer={
        <>
          <span className="mr-auto text-[12px] text-ink-400">
            {quote ? `${quote.days} jour${quote.days > 1 ? 's' : ''} de location` : 'Sélectionnez un véhicule'}
          </span>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="accent" icon={Check} onClick={submit}>
            {isEdit ? 'Enregistrer les modifications' : 'Créer la réservation'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_310px] gap-6">
        {/* ======================= Colonne formulaire ======================= */}
        <div className="space-y-6 min-w-0">
          {/* Client */}
          <section>
            <SectionHead icon={User} title="Client" />
            <div className="grid sm:grid-cols-[1fr_auto] gap-2 items-start">
              <Field error={errors.clientId}>
                <Select
                  value={form.clientId}
                  onChange={(e) => set({ clientId: e.target.value })}
                  className={errors.clientId ? 'border-rose-400' : ''}
                >
                  <option value="">— Sélectionner un client —</option>
                  {clientOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.type === 'entreprise' ? `🏢 ${c.company}` : `${c.firstName} ${c.lastName}`}
                      {c.blacklisted ? ' ⚠ liste noire' : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button variant="outline" icon={UserPlus} onClick={() => setCreatingClient(true)}>
                Nouveau
              </Button>
            </div>

            <Input
              className="mt-2 h-8.5 text-[13px]"
              placeholder="Filtrer la liste des clients…"
              value={clientQuery}
              onChange={(e) => setClientQuery(e.target.value)}
            />

            {creatingClient && (
              <QuickClientForm
                onCancel={() => setCreatingClient(false)}
                onCreate={(client) => {
                  set({ clientId: client.id })
                  setCreatingClient(false)
                }}
              />
            )}

            {form.clientId && data.clients.find((c) => c.id === form.clientId)?.blacklisted && (
              <InfoNote tone="rose" icon={AlertTriangle} className="mt-2.5">
                <strong>Client en liste noire.</strong> Vérifiez l'encours avant de valider ce contrat.
              </InfoNote>
            )}
          </section>

          {/* Période */}
          <section>
            <SectionHead icon={CalendarDays} title="Période de location" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Field label="Départ" required error={errors.startDate}>
                <Input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => set({ startDate: e.target.value })}
                  className={errors.startDate ? 'border-rose-400' : ''}
                />
              </Field>
              <Field label="Heure">
                <Input type="time" value={form.startTime} onChange={(e) => set({ startTime: e.target.value })} />
              </Field>
              <Field label="Retour" required error={errors.endDate}>
                <Input
                  type="date"
                  value={form.endDate}
                  min={form.startDate}
                  onChange={(e) => set({ endDate: e.target.value })}
                  className={errors.endDate ? 'border-rose-400' : ''}
                />
              </Field>
              <Field label="Heure">
                <Input type="time" value={form.endTime} onChange={(e) => set({ endTime: e.target.value })} />
              </Field>
            </div>

            <div className="flex flex-wrap gap-1.5 mt-3">
              {[
                { label: 'Week-end', days: 2 },
                { label: '1 semaine', days: 7 },
                { label: '2 semaines', days: 14 },
                { label: '1 mois', days: 30 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => set({ endDate: addDays(form.startDate, p.days) })}
                  className="rounded-full border border-line bg-white px-2.5 py-1 text-[11.5px] font-medium text-ink-500 hover:border-ink-300 hover:text-ink-800 transition-colors"
                >
                  {p.label}
                </button>
              ))}
              <span className="ml-auto self-center text-[12px] text-ink-400 tnum">
                {rentalDays(form.startDate, form.endDate)} jour(s) facturé(s)
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 mt-3">
              <Field label="Agence de départ">
                <Select value={form.pickupBranch} onChange={(e) => set({ pickupBranch: e.target.value })}>
                  {AGENCY_NAMES.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Agence de restitution">
                <Select value={form.returnBranch} onChange={(e) => set({ returnBranch: e.target.value })}>
                  {AGENCY_NAMES.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </Select>
              </Field>
            </div>
          </section>

          {/* Véhicule */}
          <section>
            <SectionHead
              icon={Car}
              title="Véhicule"
              right={
                <label className="flex items-center gap-2 text-[12px] text-ink-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                    className="accent-ink-900"
                  />
                  Disponibles uniquement
                </label>
              }
            />

            {errors.vehicleId && (
              <InfoNote tone="rose" icon={AlertTriangle} className="mb-3">
                {errors.vehicleId}
              </InfoNote>
            )}

            <div className="grid sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto scroll-thin pr-1">
              {shownVehicles.length === 0 && (
                <p className="col-span-2 py-8 text-center text-[13px] text-ink-400">
                  Aucun véhicule libre sur cette période. Élargissez les dates ou décochez le filtre.
                </p>
              )}
              {shownVehicles.map(({ vehicle: v, available, offFleet, alerts }) => {
                const selected = form.vehicleId === v.id
                const disabled = !available || offFleet
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={disabled && !selected}
                    onClick={() => set({ vehicleId: v.id })}
                    className={`
                      text-left rounded-xl border p-3 transition-all
                      ${
                        selected
                          ? 'border-signal-500 bg-signal-50 ring-2 ring-signal-500/20'
                          : disabled
                            ? 'border-line bg-canvas-deep/60 opacity-60 cursor-not-allowed hatch'
                            : 'border-line bg-white hover:border-ink-300 hover:shadow-[var(--shadow-card)]'
                      }
                    `}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11.5px] font-semibold tracking-wide text-ink-900 bg-canvas-deep px-1.5 py-0.5 rounded border border-line">
                            {v.plate}
                          </span>
                          {alerts.length > 0 && <AlertTriangle className="size-3.5 text-amber-500" />}
                        </div>
                        <div className="mt-1.5 text-[13.5px] font-semibold text-ink-900 truncate">
                          {v.brand} {v.model}
                        </div>
                        <div className="text-[11.5px] text-ink-500 mt-0.5">
                          {v.category} · {v.fuel} · {v.transmission}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-display text-[15px] font-bold text-ink-900 tnum">{v.dailyRate} €</div>
                        <div className="text-[10.5px] text-ink-400">par jour</div>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5">
                      {offFleet ? (
                        <Badge tone={v.status === 'entretien' ? 'amber' : 'rose'} size="sm">
                          {v.status === 'entretien' ? 'En atelier' : 'Hors service'}
                        </Badge>
                      ) : available ? (
                        <Badge tone="jade" size="sm" dot>
                          Disponible
                        </Badge>
                      ) : (
                        <Badge tone="rose" size="sm" dot>
                          Indisponible
                        </Badge>
                      )}
                      <span className="text-[10.5px] text-ink-400 tnum">
                        {v.kmIncluded} km/j · {v.mileage.toLocaleString('fr-FR')} km
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>

            {conflictPreview && (
              <InfoNote tone="rose" icon={AlertTriangle} className="mt-3">
                Conflit de planning : ce véhicule est engagé sur{' '}
                <strong>{conflictPreview.ref}</strong> du {conflictPreview.startDate} au {conflictPreview.endDate}.
              </InfoNote>
            )}
          </section>

          {/* Options */}
          <section>
            <SectionHead icon={Sparkles} title="Options & prestations" />
            <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2.5">
              {OPTIONS.map((o) => (
                <Checkbox
                  key={o.id}
                  checked={form.optionIds.includes(o.id)}
                  onChange={() => toggleOption(o.id)}
                  label={o.label}
                  hint={o.once ? `${o.price} € forfait` : `${o.price} € / jour`}
                />
              ))}
            </div>
            <Field
              className="mt-4 max-w-56"
              label="Kilométrage estimé"
              hint={vehicle ? `Forfait inclus : ${vehicle.kmIncluded} km/jour` : 'Sélectionnez un véhicule'}
            >
              <Input
                type="number"
                min="0"
                placeholder="ex. 800"
                value={form.estimatedKm}
                onChange={(e) => set({ estimatedKm: e.target.value })}
                disabled={!vehicle}
              />
            </Field>
          </section>

          {/* Suivi */}
          <section>
            <SectionHead icon={Info} title="Suivi commercial" />
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Statut de la réservation">
                <Select value={form.status} onChange={(e) => set({ status: e.target.value })}>
                  {Object.entries(RESERVATION_STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Règlement">
                <Select value={form.paymentStatus} onChange={(e) => set({ paymentStatus: e.target.value })}>
                  {Object.entries(PAYMENT_STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field className="mt-3" label="Notes internes">
              <Textarea
                rows={2}
                value={form.notes}
                onChange={(e) => set({ notes: e.target.value })}
                placeholder="Demande particulière, accessoires, remarques…"
              />
            </Field>
          </section>
        </div>

        {/* ========================= Récapitulatif ========================= */}
        <aside className="lg:sticky lg:top-0 h-fit">
          <div className="rounded-xl border border-line bg-canvas/70 overflow-hidden">
            <div className="px-4 py-3 border-b border-line bg-white">
              <h3 className="text-[13px] font-semibold text-ink-900">Récapitulatif tarifaire</h3>
              <p className="text-[11.5px] text-ink-400 mt-0.5">Calculé automatiquement, TVA 20 %</p>
            </div>

            {!vehicle ? (
              <p className="px-4 py-8 text-center text-[12.5px] text-ink-400">
                Sélectionnez un véhicule pour voir le devis.
              </p>
            ) : (
              <>
                <div className="px-4 py-3.5 space-y-2.5 text-[12.5px]">
                  <div className="flex items-center gap-2 pb-2.5 border-b border-line">
                    <span className="grid size-8 place-items-center rounded-lg bg-ink-900 text-white">
                      <Car className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-ink-900 truncate">
                        {vehicle.brand} {vehicle.model}
                      </div>
                      <div className="text-[11px] text-ink-400 font-mono">{vehicle.plate}</div>
                    </div>
                  </div>

                  <Row label={`Location (${quote.days} j × ${eur(vehicle.dailyRate)})`} value={eur(quote.base)} />
                  {quote.discount > 0 && (
                    <Row
                      label={`Remise longue durée (−${Math.round(quote.discountRate * 100)} %)`}
                      value={`− ${eur(quote.discount)}`}
                      tone="jade"
                    />
                  )}
                  {form.optionIds.map((id) => {
                    const o = OPTIONS.find((x) => x.id === id)
                    if (!o) return null
                    return (
                      <Row
                        key={id}
                        label={o.once ? `${o.label} (forfait)` : `${o.label} × ${quote.days}`}
                        value={eur(o.once ? o.price : o.price * quote.days)}
                      />
                    )
                  })}
                  {quote.extraKmTotal > 0 && (
                    <Row label={`Km supplémentaires (${quote.extraKm} km)`} value={eur(quote.extraKmTotal)} />
                  )}

                  <div className="pt-2.5 border-t border-line space-y-1.5">
                    <Row label="Total HT" value={eur(quote.subtotal)} strong />
                    <Row label="TVA 20 %" value={eur(quote.vat)} />
                  </div>
                </div>

                <div className="px-4 py-3.5 bg-ink-950 text-white">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[12px] text-ink-300">Total TTC</span>
                    <span className="font-display text-2xl font-bold tnum">{eur(quote.total)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11.5px] text-ink-400">
                    <span>Caution / empreinte</span>
                    <span className="tnum">{eur(quote.deposit)}</span>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-line space-y-2">
                  <div className="flex items-start gap-2 text-[11.5px] text-ink-500">
                    <Fuel className="size-3.5 mt-0.5 shrink-0" />
                    <span>
                      {vehicle.kmIncluded} km/jour inclus, puis {eur(vehicle.extraKmRate)}/km supplémentaire.
                    </span>
                  </div>
                  <div className="flex items-start gap-2 text-[11.5px] text-ink-500">
                    <MapPin className="size-3.5 mt-0.5 shrink-0" />
                    <span>
                      Départ {form.pickupBranch} · retour {form.returnBranch}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {vehicle && vehicleAlerts(vehicle).length > 0 && (
            <InfoNote tone="amber" icon={AlertTriangle} className="mt-3">
              <strong>{vehicle.plate}</strong> :{' '}
              {vehicleAlerts(vehicle)
                .map((a) => a.label.toLowerCase())
                .join(', ')}{' '}
              à surveiller avant mise en location.
            </InfoNote>
          )}
        </aside>
      </div>
    </Modal>
  )
}

/* --------------------------- Sous-composants --------------------------- */

function SectionHead({ icon: Icon, title, right }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <div className="flex items-center gap-2">
        <Icon className="size-4 text-ink-400" />
        <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-700">{title}</h3>
      </div>
      {right}
    </div>
  )
}

function Row({ label, value, strong, tone }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={`truncate ${strong ? 'font-semibold text-ink-900' : 'text-ink-500'}`}>{label}</span>
      <span
        className={`tnum shrink-0 ${
          strong ? 'font-semibold text-ink-900' : tone === 'jade' ? 'text-jade-600 font-medium' : 'text-ink-700'
        }`}
      >
        {value}
      </span>
    </div>
  )
}

/** Création rapide d'un client sans quitter le formulaire de réservation. */
function QuickClientForm({ onCancel, onCreate }) {
  const { actions } = useApp()
  const [form, setForm] = useState({ type: 'particulier', firstName: '', lastName: '', company: '', email: '', phone: '', city: '' })

  const submit = () => {
    if (form.type === 'entreprise' ? !form.company : !form.lastName) return
    const created = actions.addClient({
      ...form,
      firstName: form.firstName || form.company,
      lastName: form.lastName || '',
      licenseNumber: '',
      licenseExpiry: '',
      createdAt: todayISO(),
    })
    onCreate(created)
  }

  return (
    <div className="mt-3 rounded-xl border border-signal-200 bg-signal-50/60 p-3.5 anim-slide">
      <div className="flex items-center gap-2 mb-3">
        <Building2 className="size-3.5 text-signal-600" />
        <span className="text-[12.5px] font-semibold text-signal-700">Création rapide d'un client</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Type">
          <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="h-8.5 text-[13px]">
            <option value="particulier">Particulier</option>
            <option value="entreprise">Entreprise</option>
          </Select>
        </Field>
        {form.type === 'entreprise' ? (
          <Field label="Raison sociale">
            <Input className="h-8.5 text-[13px]" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          </Field>
        ) : (
          <Field label="Prénom">
            <Input className="h-8.5 text-[13px]" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
          </Field>
        )}
        <Field label={form.type === 'entreprise' ? 'Contact (nom)' : 'Nom'}>
          <Input className="h-8.5 text-[13px]" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
        </Field>
        <Field label="Téléphone">
          <Input className="h-8.5 text-[13px]" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="E-mail" className="col-span-2">
          <Input className="h-8.5 text-[13px]" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-3">
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Annuler
        </Button>
        <Button size="sm" variant="accent" icon={Plus} onClick={submit}>
          Créer et sélectionner
        </Button>
      </div>
    </div>
  )
}
