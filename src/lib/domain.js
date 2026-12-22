/* ------------------------------------------------------------------ *
 * AutoLoc — règles métier de la location de véhicules
 * Tarification, disponibilité de flotte, statuts, conformité.
 * ------------------------------------------------------------------ */

import { addDays, daysBetween, eur, fromISO, rentalDays, todayISO } from './utils.js'

/* ============================ Référentiels ========================= */

export const VEHICLE_CATEGORIES = [
  { id: 'economique', label: 'Économique', color: 'ink' },
  { id: 'citadine', label: 'Citadine', color: 'violet' },
  { id: 'compacte', label: 'Compacte', color: 'jade' },
  { id: 'berline', label: 'Berline', color: 'amber' },
  { id: 'suv', label: 'SUV', color: 'signal' },
  { id: 'utilitaire', label: 'Utilitaire', color: 'ink' },
  { id: 'electrique', label: 'Électrique', color: 'jade' },
]

export const FUELS = ['Essence', 'Diesel', 'Hybride', 'Électrique', 'GPL']
export const TRANSMISSIONS = ['Manuelle', 'Automatique']

export const VEHICLE_STATUS = {
  disponible: { label: 'Disponible', tone: 'jade' },
  loue: { label: 'En location', tone: 'signal' },
  reserve: { label: 'Réservé', tone: 'violet' },
  entretien: { label: 'En atelier', tone: 'amber' },
  hors_service: { label: 'Hors service', tone: 'rose' },
}

export const RESERVATION_STATUS = {
  devis: { label: 'Devis', tone: 'ink' },
  confirmee: { label: 'Confirmée', tone: 'violet' },
  en_cours: { label: 'En cours', tone: 'signal' },
  terminee: { label: 'Terminée', tone: 'jade' },
  annulee: { label: 'Annulée', tone: 'rose' },
}

export const PAYMENT_STATUS = {
  impaye: { label: 'Impayé', tone: 'rose' },
  acompte: { label: 'Acompte reçu', tone: 'amber' },
  paye: { label: 'Payé', tone: 'jade' },
}

export const CLIENT_TYPES = {
  particulier: { label: 'Particulier', tone: 'ink' },
  entreprise: { label: 'Entreprise', tone: 'violet' },
}

export const MAINTENANCE_TYPES = {
  entretien: { label: 'Entretien', tone: 'amber' },
  controle_technique: { label: 'Contrôle technique', tone: 'violet' },
  assurance: { label: 'Assurance', tone: 'jade' },
  reparation: { label: 'Réparation', tone: 'rose' },
  pneumatiques: { label: 'Pneumatiques', tone: 'ink' },
  revision: { label: 'Révision constructeur', tone: 'amber' },
}

export const MAINTENANCE_STATUS = {
  planifie: { label: 'Planifié', tone: 'ink' },
  en_cours: { label: 'En cours', tone: 'amber' },
  termine: { label: 'Terminé', tone: 'jade' },
  retard: { label: 'En retard', tone: 'rose' },
}

export const INVOICE_STATUS = {
  brouillon: { label: 'Brouillon', tone: 'ink' },
  envoyee: { label: 'Envoyée', tone: 'violet' },
  payee: { label: 'Payée', tone: 'jade' },
  en_retard: { label: 'En retard', tone: 'rose' },
}

/** Points de départ / restitution proposés par défaut. */
export const AGENCY_NAMES = [
  'Agence Centre-ville',
  'Agence Gare TGV',
  'Agence Aéroport',
  'Livraison domicile',
]

/* ============================ Options ============================== */

/** Options payantes : prix par jour, ou forfait unique si `once`. */
export const OPTIONS = [
  { id: 'gps', label: 'GPS', price: 5, once: false },
  { id: 'siege_bebe', label: 'Siège bébé', price: 4, once: false },
  { id: 'conducteur_add', label: 'Conducteur additionnel', price: 8, once: false },
  { id: 'assurance_premium', label: 'Assurance tous risques', price: 12, once: false },
  { id: 'livraison', label: 'Livraison / reprise', price: 35, once: true },
  { id: 'plein_carburant', label: 'Plein au départ', price: 60, once: true },
]

export const optionById = (id) => OPTIONS.find((o) => o.id === id)

/* ========================== Tarification =========================== */

/**
 * Calcule le prix d'une location.
 * - Remise dégressive sur la durée : 7 j → -5 %, 14 j → -10 %, 30 j → -18 %
 * - Caution : 800 € (1 500 € pour les catégories premium)
 */
export function computeQuote({
  dailyRate = 0,
  startDate,
  endDate,
  optionIds = [],
  kmIncluded = 250,
  estimatedKm = null,
  extraKmRate = 0.25,
  depositOverride = null,
}) {
  const days = rentalDays(startDate, endDate)
  const base = dailyRate * days

  const discountRate = days >= 30 ? 0.18 : days >= 14 ? 0.1 : days >= 7 ? 0.05 : 0
  const discount = round2(base * discountRate)

  const optionsTotal = round2(
    optionIds.reduce((total, id) => {
      const opt = optionById(id)
      if (!opt) return total
      return total + (opt.once ? opt.price : opt.price * days)
    }, 0),
  )

  const extraKm = estimatedKm != null ? Math.max(0, estimatedKm - kmIncluded * days) : 0
  const extraKmTotal = round2(extraKm * extraKmRate)

  const subtotal = round2(base - discount + optionsTotal + extraKmTotal)
  const vat = round2(subtotal * 0.2)
  const total = round2(subtotal + vat)

  return {
    days,
    base: round2(base),
    discountRate,
    discount,
    optionsTotal,
    extraKm,
    extraKmTotal,
    subtotal,
    vat,
    total,
    deposit: depositOverride ?? (dailyRate >= 100 ? 1500 : 800),
  }
}

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

/** Caution standard par catégorie */
export const standardDeposit = (vehicle) => (vehicle?.dailyRate >= 100 ? 1500 : 800)

/* ========================= Disponibilité =========================== */

const BLOCKING = new Set(['confirmee', 'en_cours', 'terminee'])

/**
 * Un véhicule est-il libre sur [start, end] ?
 * On raisonne en intervalles semi-ouverts : un retour le 10 à 9h libère
 * le véhicule pour un départ le 10.
 * `excludeId` permet d'ignorer la réservation en cours d'édition.
 */
export function isVehicleAvailable(vehicleId, start, end, reservations, excludeId = null) {
  if (!vehicleId || !start || !end) return false
  return !reservations.some(
    (r) =>
      r.vehicleId === vehicleId &&
      r.id !== excludeId &&
      BLOCKING.has(r.status) &&
      start < r.endDate &&
      r.startDate < end,
  )
}

/** Ids des véhicules libres sur une période */
export function availableVehicleIds(start, end, reservations, vehicles, excludeId = null) {
  return vehicles
    .filter((v) => v.status !== 'hors_service' && v.status !== 'entretien')
    .filter((v) => isVehicleAvailable(v.id, start, end, reservations, excludeId))
    .map((v) => v.id)
}

/** Prochaine location planifiée d'un véhicule (aujourd'hui ou plus tard) */
export function nextBooking(vehicleId, reservations) {
  const today = todayISO()
  return reservations
    .filter((r) => r.vehicleId === vehicleId && BLOCKING.has(r.status) && r.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0]
}

/** Conflits détectés dans le planning : paires de réservations qui se chevauchent */
export function findConflicts(reservations) {
  const byVehicle = {}
  reservations
    .filter((r) => BLOCKING.has(r.status))
    .forEach((r) => {
      ;(byVehicle[r.vehicleId] ||= []).push(r)
    })

  const conflicts = []
  Object.entries(byVehicle).forEach(([vehicleId, list]) => {
    const sorted = [...list].sort((a, b) => a.startDate.localeCompare(b.startDate))
    for (let i = 0; i < sorted.length - 1; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        if (sorted[j].startDate < sorted[i].endDate) {
          conflicts.push({ vehicleId, a: sorted[i], b: sorted[j] })
        }
      }
    }
  })
  return conflicts
}

/**
 * Statut « réel » d'un véhicule, déduit du planning plutôt que saisi à la main.
 * Priorité : atelier > hors service > en location > réservé > disponible.
 */
export function effectiveVehicleStatus(vehicle, reservations) {
  if (vehicle.status === 'entretien' || vehicle.status === 'hors_service') return vehicle.status
  const today = todayISO()
  const tomorrow = addDays(today, 1)

  const ongoing = reservations.find(
    (r) =>
      r.vehicleId === vehicle.id &&
      (r.status === 'en_cours' ||
        (r.status === 'confirmee' && r.startDate <= today && r.endDate > today)),
  )
  if (ongoing) return 'loue'

  const upcoming = reservations.find(
    (r) =>
      r.vehicleId === vehicle.id &&
      r.status === 'confirmee' &&
      r.startDate > today &&
      r.startDate <= addDays(tomorrow, 3),
  )
  if (upcoming) return 'reserve'

  return 'disponible'
}

/* ========================== Conformité ============================= */

/** Alertes réglementaires et d'entretien d'un véhicule. */
export function vehicleAlerts(vehicle) {
  const today = todayISO()
  const alerts = []

  const push = (kind, date, label, warnDays) => {
    if (!date) return
    const days = daysBetween(today, date)
    if (days <= warnDays) {
      alerts.push({
        kind,
        date,
        label,
        days,
        level: days < 0 ? 'critique' : days <= 14 ? 'urgent' : 'attention',
      })
    }
  }

  push('controle_technique', vehicle.technicalControlExpiry, 'Contrôle technique', 30)
  push('assurance', vehicle.insuranceExpiry, 'Assurance', 30)

  if (vehicle.nextServiceKm && vehicle.mileage >= vehicle.nextServiceKm - 1500) {
    alerts.push({
      kind: 'entretien',
      label: 'Révision à prévoir',
      days: null,
      level: vehicle.mileage >= vehicle.nextServiceKm ? 'critique' : 'attention',
      detail: `${vehicle.nextServiceKm - vehicle.mileage} km restants`,
    })
  }

  return alerts
}

/* =========================== Statistiques ========================== */

const REVENUE_STATUSES = new Set(['confirmee', 'en_cours', 'terminee'])

export const isRevenue = (r) => REVENUE_STATUSES.has(r.status)

/** Chiffre d'affaires HT sur une liste de réservations */
export const revenueOf = (reservations) =>
  reservations.filter(isRevenue).reduce((t, r) => t + (r.subtotal ?? 0), 0)

/** Taux d'occupation de la flotte sur une période (jours loués / jours offerts) */
export function occupancyRate(vehicles, reservations, start, end) {
  const fleet = vehicles.filter((v) => v.status !== 'hors_service')
  if (!fleet.length) return 0
  const capacity = fleet.length * Math.max(1, daysBetween(start, end))
  const used = reservations
    .filter((r) => isRevenue(r) && r.vehicleId)
    .reduce((total, r) => {
      const from = r.startDate > start ? r.startDate : start
      const to = r.endDate < end ? r.endDate : end
      return total + Math.max(0, daysBetween(from, to))
    }, 0)
  return capacity ? Math.min(1, used / capacity) : 0
}

/** Répartition des réservations par statut */
export function statusBreakdown(reservations) {
  return Object.keys(RESERVATION_STATUS).map((key) => ({
    key,
    ...RESERVATION_STATUS[key],
    count: reservations.filter((r) => r.status === key).length,
  }))
}

/**
 * Agrégats mensuels sur les N derniers mois (pour le graphique du tableau de bord).
 */
export function monthlySeries(reservations, months = 6) {
  const now = fromISO(todayISO())
  const buckets = []
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}`
    buckets.push({
      key,
      label: new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(d).replace('.', ''),
      revenue: 0,
      count: 0,
    })
  }
  const index = Object.fromEntries(buckets.map((b) => [b.key, b]))
  reservations.filter(isRevenue).forEach((r) => {
    const b = index[(r.startDate || '').slice(0, 7)]
    if (b) {
      b.revenue += r.subtotal ?? 0
      b.count += 1
    }
  })
  return buckets
}

/** Top clients par chiffre d'affaires */
export function topClients(clients, reservations, limit = 5) {
  return clients
    .map((c) => {
      const own = reservations.filter((r) => r.clientId === c.id && isRevenue(r))
      return { client: c, revenue: revenueOf(own), count: own.length }
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit)
}

/** Top véhicules par rentabilité (revenu généré, hors coûts) */
export function topVehicles(vehicles, reservations, limit = 5) {
  return vehicles
    .map((v) => {
      const own = reservations.filter((r) => r.vehicleId === v.id && isRevenue(r))
      const days = own.reduce((t, r) => t + rentalDays(r.startDate, r.endDate), 0)
      return { vehicle: v, revenue: revenueOf(own), count: own.length, days }
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit)
}

/** Revenu par véhicule = revenu / jours loués (indicateur de rentabilité) */
export function revenuePerDay(vehicle, reservations) {
  const own = reservations.filter((r) => r.vehicleId === vehicle.id && isRevenue(r))
  const days = own.reduce((t, r) => t + rentalDays(r.startDate, r.endDate), 0)
  return days ? revenueOf(own) / days : 0
}

/* ============================ Factures ============================= */

export function nextInvoiceNumber(invoices) {
  const year = new Date().getFullYear()
  const prefix = `FA-${year}-`
  const nums = invoices
    .map((i) => i.number)
    .filter((n) => n?.startsWith(prefix))
    .map((n) => parseInt(n.slice(prefix.length), 10))
    .filter((n) => Number.isFinite(n))
  const next = (nums.length ? Math.max(...nums) : 0) + 1
  return `${prefix}${`${next}`.padStart(4, '0')}`
}

export function nextReservationRef(reservations) {
  const year = new Date().getFullYear()
  const prefix = `RES-${year}-`
  const nums = reservations
    .map((r) => r.ref)
    .filter((n) => n?.startsWith(prefix))
    .map((n) => parseInt(n.slice(prefix.length), 10))
    .filter((n) => Number.isFinite(n))
  const next = (nums.length ? Math.max(...nums) : 0) + 1
  return `${prefix}${`${next}`.padStart(4, '0')}`
}

/** Une facture est en retard si échue et non payée */
export function invoiceEffectiveStatus(invoice) {
  if (invoice.status === 'payee' || invoice.status === 'brouillon') return invoice.status
  return invoice.dueDate && invoice.dueDate < todayISO() ? 'en_retard' : invoice.status
}

/* ======================== État des lieux =========================== */

export const FUEL_LEVELS = ['Vide', '1/4', '1/2', '3/4', 'Plein']

export const DAMAGE_ZONES = [
  'Avant',
  'Capot',
  'Pare-brise',
  'Aile avant gauche',
  'Aile avant droite',
  'Porte avant gauche',
  'Porte avant droite',
  'Porte arrière gauche',
  'Porte arrière droite',
  'Toit',
  'Hayon / coffre',
  'Aile arrière gauche',
  'Aile arrière droite',
  'Jante avant gauche',
  'Jante avant droite',
  'Jante arrière gauche',
  'Jante arrière droite',
  'Rétroviseur gauche',
  'Rétroviseur droit',
  'Intérieur',
]

export const DAMAGE_SEVERITY = {
  leger: { label: 'Léger', tone: 'amber' },
  moyen: { label: 'Moyen', tone: 'signal' },
  grave: { label: 'Grave', tone: 'rose' },
}

/**
 * Facture les kilomètres excédentaires au retour.
 * Le contrat prévoit un forfait de `kmIncluded` par jour.
 */
export function checkoutCharges(reservation, vehicle, checkin) {
  if (!vehicle || !checkin?.mileage || !reservation?.checkout?.mileage) {
    return { extraKm: 0, amount: 0, fuelMissing: 0, fuelAmount: 0, damages: 0, total: 0 }
  }
  const days = rentalDays(reservation.startDate, reservation.endDate)
  const driven = Math.max(0, checkin.mileage - reservation.checkout.mileage)
  const allowance = (vehicle.kmIncluded ?? 250) * days
  const extraKm = Math.max(0, driven - allowance)
  const amount = round2(extraKm * (vehicle.extraKmRate ?? 0.25))

  const fuelScale = FUEL_LEVELS.indexOf(checkin.fuel) - FUEL_LEVELS.indexOf(reservation.checkout.fuel)
  const fuelMissing = fuelScale < 0 ? -fuelScale : 0
  const fuelAmount = round2(fuelMissing * 18)

  const damages = round2(
    (checkin.damages ?? []).reduce((t, d) => t + (Number(d.cost) || 0), 0),
  )

  return {
    driven,
    allowance,
    extraKm,
    amount,
    fuelMissing,
    fuelAmount,
    damages,
    total: round2(amount + fuelAmount + damages),
  }
}

/* ============================ Devise =============================== */

/** Format DH (dirham marocain) — 100,00 DH avec séparateur d'espace. */
export const dh = (n) =>
  new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(+n) ? +n : 0)

/** Montant DH arrondi pour les KPI. */
export const dhRound = (n) =>
  new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(+n) ? +n : 0)

/** Numéro d'ICE marocain formaté (15 chiffres). */
export const formatICE = (ice) => {
  const s = String(ice ?? '').replace(/\D/g, '')
  if (s.length !== 15) return s
  return `${s.slice(0, 3)} ${s.slice(3, 6)} ${s.slice(6, 10)} ${s.slice(10, 15)}`
}
