/* ------------------------------------------------------------------ *
 * AutoLoc — jeu de données de démonstration
 *
 * Les dates sont générées RELATIVEMENT à aujourd'hui pour que le
 * tableau de bord reste crédible quelle que soit la date d'ouverture.
 * Le générateur est déterministe (PRNG à graine fixe) : le même jeu
 * de données est produit à chaque réinitialisation.
 * ------------------------------------------------------------------ */

import { addDays, todayISO, uid, rentalDays } from './utils.js'
import { computeQuote, OPTIONS } from './domain.js'

/* --------------------------- PRNG stable --------------------------- */
function mulberry32(a) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length]
const pickN = (rng, arr, n) => {
  const pool = [...arr]
  const out = []
  while (out.length < n && pool.length) out.push(...pool.splice(Math.floor(rng() * pool.length), 1))
  return out
}
const between = (rng, min, max) => min + Math.floor(rng() * (max - min + 1))

/* ============================== Agence ============================= */

export const AGENCY_PROFILE = {
  name: 'AutoLoc',
  legalName: 'AutoLoc SARL',
  tagline: 'Location de véhicules — Maroc',
  address: '42 avenue Hassan II',
  zip: '20100',
  city: 'Casablanca',
  phone: '+212 5 22 98 76 54',
  email: 'contact@autoloc.ma',
  ice: '001234567890015',
  vatRate: 0.2,
  iban: 'MA61 001 090 0001 123456789012 43',
  bic: 'BCMAMAMCXXX',
  capital: '250 000 DH',
  rc: 'RC Casablanca 123456',
  openingHours: 'Lun–Sam 08:30–19:30 · Dim 09:00–13:00',
}

export const BRANCHES = [
  { id: 'centre', name: 'Agence Centre-ville', address: '42 av. Hassan II, 20100 Casablanca', phone: '+212 5 22 98 76 54' },
  { id: 'gare', name: 'Agence Casa Voyageurs', address: 'Gare Casa Voyageurs, 20100 Casablanca', phone: '+212 5 22 98 76 55' },
  { id: 'airport', name: 'Agence Aéroport Mohammed V', address: 'Aéroport Mohammed V, Nouasseur', phone: '+212 5 22 98 76 56' },
]

export const AGENCY_NAMES = BRANCHES.map((b) => b.name).concat('Livraison domicile')

/* ============================= Véhicules =========================== */

const VEHICLE_SPECS = [
  ['AB-123-CD', 'Renault', 'Clio V', 'citadine', 2023, 'Essence', 'Manuelle', 5, 45, 250, 0.28, 41250],
  ['EF-456-GH', 'Peugeot', '208 Allure', 'citadine', 2024, 'Essence', 'Automatique', 5, 49, 250, 0.28, 22840],
  ['IJ-789-KL', 'Citroën', 'C3 Shine', 'citadine', 2023, 'Essence', 'Manuelle', 5, 44, 250, 0.28, 38900],
  ['MN-012-OP', 'Dacia', 'Sandero Stepway', 'economique', 2022, 'GPL', 'Manuelle', 5, 38, 300, 0.22, 67400],
  ['QR-345-ST', 'Toyota', 'Yaris Hybride', 'citadine', 2024, 'Hybride', 'Automatique', 5, 54, 300, 0.26, 18300],
  ['UV-678-WX', 'Volkswagen', 'Golf 8 Life', 'compacte', 2023, 'Diesel', 'Automatique', 5, 64, 300, 0.30, 44100],
  ['YZ-901-AB', 'Peugeot', '3008 GT', 'suv', 2024, 'Hybride', 'Automatique', 5, 89, 300, 0.35, 15600],
  ['CD-234-EF', 'Renault', 'Captur E-Tech', 'suv', 2023, 'Hybride', 'Automatique', 5, 74, 300, 0.32, 31200],
  ['GH-567-IJ', 'BMW', 'Série 3 320d', 'berline', 2023, 'Diesel', 'Automatique', 5, 122, 350, 0.42, 52700],
  ['KL-890-MN', 'Mercedes-Benz', 'Classe A 180', 'berline', 2024, 'Essence', 'Automatique', 5, 115, 350, 0.40, 19800],
  ['OP-123-QR', 'Audi', 'A3 Sportback', 'berline', 2022, 'Diesel', 'Automatique', 5, 108, 350, 0.40, 71500],
  ['ST-456-UV', 'Tesla', 'Model 3 Long Range', 'electrique', 2024, 'Électrique', 'Automatique', 5, 139, 400, 0.35, 24600],
  ['WX-789-YZ', 'Fiat', '500 Dolcevita', 'citadine', 2022, 'Essence', 'Manuelle', 4, 42, 200, 0.28, 58300],
  ['AB-234-CD', 'Ford', 'Transit Custom', 'utilitaire', 2023, 'Diesel', 'Manuelle', 3, 96, 400, 0.30, 46200],
  ['EF-567-GH', 'Renault', 'Trafic Grand Confort', 'utilitaire', 2022, 'Diesel', 'Manuelle', 9, 108, 400, 0.30, 88600],
  ['IJ-890-KL', 'MINI', 'Cooper S', 'citadine', 2023, 'Essence', 'Manuelle', 4, 69, 250, 0.35, 27400],
  ['MN-123-OP', 'Volvo', 'XC40 Recharge', 'suv', 2024, 'Hybride', 'Automatique', 5, 99, 300, 0.36, 12900],
  ['QR-456-ST', 'Škoda', 'Octavia Combi', 'berline', 2023, 'Diesel', 'Automatique', 5, 79, 350, 0.30, 39600],
]

function buildVehicles(rng) {
  const today = todayISO()
  return VEHICLE_SPECS.map((spec, i) => {
    const [
      plate, brand, model, category, year, fuel, transmission, seats,
      dailyRate, kmIncluded, extraKmRate, mileage,
    ] = spec

    // Un véhicule sur six est immobilisé (atelier) ; les autres roulent.
    const status = i === 6 ? 'entretien' : i === 14 ? 'hors_service' : 'disponible'

    return {
      id: `veh_${plate.replace(/[^A-Z0-9]/g, '').toLowerCase()}`,
      plate,
      brand,
      model,
      category,
      year,
      fuel,
      transmission,
      seats,
      dailyRate,
      kmIncluded,
      extraKmRate,
      mileage,
      status,
      branchId: pick(rng, ['centre', 'centre', 'gare', 'airport']),
      color: pick(rng, ['Blanc nacré', 'Gris ardoise', 'Noir onyx', 'Bleu iron', 'Rouge passion', 'Argent métal']),
      image: [
        'https://images.unsplash.com/photo-1550355191-aa80b15b581c?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1553440569-bcc63803a83d?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1563720223185-11003d516935?w=800&auto=format&fit=crop&q=80',
      ][i % 8],
      // Dates réglementaires : étalées de -20 j à +330 j
      technicalControlExpiry: addDays(today, between(rng, -18, 330)),
      insuranceExpiry: addDays(today, between(rng, -6, 300)),
      nextServiceKm: mileage + between(rng, 200, 12000),
      purchaseDate: `${year}-0${between(rng, 1, 9)}-1${between(rng, 0, 9)}`,
      purchasePrice: between(rng, 14000, 48000),
      notes: '',
    }
  })
}

/* ============================== Clients ============================ */

const CLIENT_SPECS = [
  ['particulier', 'Camille', 'Berthier', 'camille.berthier@email.ma', '06 12 44 87 21', 'Casablanca'],
  ['particulier', 'Yanis', 'Moreau', 'yanis.moreau@email.ma', '06 78 21 09 55', 'Casablanca'],
  ['entreprise', 'Sophie', 'Lambert', 's.lambert@bativia.ma', '05 22 22 78 40', 'Casablanca'],
  ['particulier', 'Thomas', 'Nguyen', 'thomas.nguyen@email.ma', '06 45 88 12 33', 'Rabat'],
  ['particulier', 'Inès', 'Rahmani', 'ines.rahmani@email.ma', '06 33 90 77 18', 'Casablanca'],
  ['entreprise', 'Marc', 'Delaunay', 'm.delaunay@transports-delaunay.ma', '05 22 60 11 09', 'Salé'],
  ['particulier', 'Léa', 'Fontaine', 'lea.fontaine@email.ma', '06 55 41 20 76', 'Marrakech'],
  ['particulier', 'Karim', 'Benali', 'karim.benali@email.ma', '07 11 63 94 02', 'Casablanca'],
  ['particulier', 'Julien', 'Pereira', 'julien.pereira@email.ma', '06 84 27 55 31', 'Casablanca'],
  ['entreprise', 'Nadia', 'Cherif', 'n.cherif@clinique-sainte-claire.ma', '05 22 17 33 88', 'Casablanca'],
  ['particulier', 'Hugo', 'Marchand', 'hugo.marchand@email.ma', '07 62 14 88 40', 'Tanger'],
  ['particulier', 'Élodie', 'Girard', 'elodie.girard@email.ma', '06 09 73 26 15', 'Casablanca'],
  ['particulier', 'Antoine', 'Rousseau', 'antoine.rousseau@email.ma', '06 41 55 90 27', 'Agadir'],
  ['entreprise', 'Claire', 'Vasseur', 'c.vasseur@groupe-aventis.ma', '05 22 08 44 12', 'Casablanca'],
  ['particulier', 'Maxime', 'Lefèvre', 'maxime.lefevre@email.ma', '07 88 31 02 64', 'Tétouan'],
  ['particulier', 'Sarah', 'Cohen', 'sarah.cohen@email.ma', '06 27 90 41 83', 'Casablanca'],
  ['particulier', 'Bastien', 'Ollivier', 'bastien.ollivier@email.ma', '07 03 66 71 29', 'Fès'],
  ['entreprise', 'Farid', 'Ziani', 'f.ziani@ziani-btp.ma', '05 22 55 12 70', 'Rabat'],
  ['particulier', 'Manon', 'Dubreuil', 'manon.dubreuil@email.ma', '06 71 38 25 90', 'Casablanca'],
  ['particulier', 'Pierre', 'Gauthier', 'pierre.gauthier@email.ma', '07 24 80 16 57', 'Casablanca'],
  ['particulier', 'Amélie', 'Bertrand', 'amelie.bertrand@email.ma', '06 90 12 47 38', 'Mohammedia'],
  ['entreprise', 'Rachid', 'Amrani', 'r.amrani@logipro.ma', '05 22 77 30 21', 'Casablanca'],
  ['particulier', 'Chloé', 'Reynaud', 'chloe.reynaud@email.ma', '07 51 29 63 04', 'Casablanca'],
  ['particulier', 'Damien', 'Perrot', 'damien.perrot@email.ma', '06 18 95 72 46', 'El Jadida'],
]

function buildClients(rng) {
  const today = todayISO()
  return CLIENT_SPECS.map(([type, firstName, lastName, email, phone, city], i) => {
    const isPro = type === 'entreprise'
    return {
      id: `cli_${lastName.toLowerCase().replace(/[^a-z]/g, '')}${i}`,
      type,
      firstName,
      lastName,
      company: isPro ? companyFor(lastName) : '',
      email,
      phone,
      address: `${between(rng, 1, 120)} ${pick(rng, ['rue', 'avenue', 'chemin', 'boulevard', 'impasse'])} ${pick(rng, ['des Oliviers', 'de la Gare', 'Mistral', 'du Port', 'Jean Jaurès', 'des Lavandes', 'Pasteur', 'de la République'])}`,
      zip: pick(rng, ['13100', '13090', '13008', '13300', '13500', '13400', '13127', '13600']),
      city,
      licenseNumber: `${between(rng, 10, 99)}${between(rng, 100000, 999999)}${between(rng, 10, 99)}`,
      licenseIssued: `20${between(rng, 8, 21)}-0${between(rng, 1, 9)}-${between(rng, 10, 28)}`,
      licenseExpiry: addDays(today, between(rng, 400, 2600)),
      idNumber: `ID${between(rng, 1000000, 9999999)}`,
      birthDate: `19${between(rng, 68, 99)}-0${between(rng, 1, 9)}-${between(rng, 10, 28)}`,
      company_vat: isPro ? `FR${between(rng, 10, 99)}${between(rng, 100000000, 999999999)}` : '',
      createdAt: addDays(today, -between(rng, 5, 900)),
      blacklisted: i === 16,
      notes: i === 16 ? 'Impayé de 640 € sur la location RES-2025-0188. Relance mise en demeure.' : '',
      tags: isPro ? ['Compte pro', 'Facturation mensuelle'] : [],
    }
  })
}

function companyFor(lastName) {
  const map = {
    Lambert: 'Bativia SARL',
    Delaunay: 'Transports Delaunay',
    Cherif: 'Clinique Sainte-Claire',
    Vasseur: 'Groupe Aventis',
    Ziani: 'Ziani BTP',
    Amrani: 'LogiPro Méditerranée',
  }
  return map[lastName] ?? `${lastName} & Cie`
}

/* =========================== Réservations ========================== */

/**
 * Alloue des réservations en évitant tout conflit sur un même véhicule.
 * Les véhicules les moins utilisés sont choisis en priorité, ce qui
 * produit un planning dense et réaliste.
 */
function buildReservations(rng, vehicles, clients) {
  const today = todayISO()
  const reservations = []
  const usage = Object.fromEntries(vehicles.map((v) => [v.id, 0]))
  const booked = Object.fromEntries(vehicles.map((v) => [v.id, []]))

  const assign = (start, end) => {
    const candidates = vehicles
      .filter((v) => v.status !== 'hors_service' && v.status !== 'entretien')
      .sort((a, b) => usage[a.id] - usage[b.id] || rng() - 0.5)
    for (const v of candidates) {
      const clash = booked[v.id].some((iv) => start < iv.end && iv.start < end)
      if (!clash) {
        booked[v.id].push({ start, end })
        usage[v.id] += rentalDays(start, end)
        return v
      }
    }
    return null
  }

  let counter = 0
  const ref = () => {
    counter += 1
    return `RES-${new Date().getFullYear()}-${`${counter}`.padStart(4, '0')}`
  }

  /* --- Historique : locations terminées sur ~7 mois ----------------- */
  for (let i = 0; i < 148; i++) {
    const startOffset = -between(rng, 6, 210)
    const days = pick(rng, [1, 2, 2, 3, 3, 3, 4, 4, 5, 7, 7, 10, 14])
    const start = addDays(today, startOffset)
    const end = addDays(start, days)
    if (end >= today) continue

    const vehicle = assign(start, end)
    if (!vehicle) continue
    const client = pick(rng, clients)
    const optionIds = pickN(rng, OPTIONS.map((o) => o.id), between(rng, 0, 3))
    const quote = computeQuote({
      dailyRate: vehicle.dailyRate,
      startDate: start,
      endDate: end,
      optionIds,
      kmIncluded: vehicle.kmIncluded,
    })
    const kmDriven = between(rng, 80, 260) * days
    const checkoutKm = vehicle.mileage - between(rng, 5000, 60000)

    reservations.push({
      id: uid('res'),
      ref: ref(),
      vehicleId: vehicle.id,
      clientId: client.id,
      startDate: start,
      endDate: end,
      pickupBranch: pick(rng, AGENCY_NAMES),
      returnBranch: pick(rng, AGENCY_NAMES),
      optionIds,
      ...quote,
      status: rng() < 0.06 ? 'annulee' : 'terminee',
      paymentStatus: rng() < 0.05 ? 'impaye' : 'paye',
      createdAt: addDays(start, -between(rng, 1, 30)),
      notes: '',
      checkout: {
        mileage: Math.max(0, checkoutKm),
        fuel: pick(rng, ['Plein', 'Plein', '3/4']),
        date: start,
        damages: [],
      },
      checkin: {
        mileage: Math.max(0, checkoutKm) + kmDriven,
        fuel: pick(rng, ['Plein', '3/4', '1/2', '1/2', '1/4']),
        date: end,
        damages: [],
      },
    })
  }

  /* --- Locations en cours ------------------------------------------- */
  for (let i = 0; i < 7; i++) {
    const start = addDays(today, -between(rng, 1, 5))
    const end = addDays(today, between(rng, 1, 9))
    const vehicle = assign(start, end)
    if (!vehicle) continue
    const client = pick(rng, clients)
    const optionIds = pickN(rng, OPTIONS.map((o) => o.id), between(rng, 0, 2))
    const quote = computeQuote({
      dailyRate: vehicle.dailyRate,
      startDate: start,
      endDate: end,
      optionIds,
      kmIncluded: vehicle.kmIncluded,
    })
    reservations.push({
      id: uid('res'),
      ref: ref(),
      vehicleId: vehicle.id,
      clientId: client.id,
      startDate: start,
      endDate: end,
      pickupBranch: pick(rng, AGENCY_NAMES),
      returnBranch: pick(rng, AGENCY_NAMES),
      optionIds,
      ...quote,
      status: 'en_cours',
      paymentStatus: rng() < 0.25 ? 'acompte' : 'paye',
      createdAt: addDays(start, -between(rng, 2, 25)),
      notes: '',
      checkout: {
        mileage: vehicle.mileage - between(rng, 200, 4000),
        fuel: 'Plein',
        date: start,
        damages: [],
      },
      checkin: null,
    })
  }

  /* --- Départs à venir ---------------------------------------------- */
  for (let i = 0; i < 34; i++) {
    const start = addDays(today, between(rng, 0, 75))
    const days = pick(rng, [1, 2, 3, 3, 4, 5, 7, 7, 12, 21])
    const end = addDays(start, days)
    const vehicle = assign(start, end)
    if (!vehicle) continue
    const client = pick(rng, clients)
    const optionIds = pickN(rng, OPTIONS.map((o) => o.id), between(rng, 0, 3))
    const quote = computeQuote({
      dailyRate: vehicle.dailyRate,
      startDate: start,
      endDate: end,
      optionIds,
      kmIncluded: vehicle.kmIncluded,
    })
    reservations.push({
      id: uid('res'),
      ref: ref(),
      vehicleId: vehicle.id,
      clientId: client.id,
      startDate: start,
      endDate: end,
      pickupBranch: pick(rng, AGENCY_NAMES),
      returnBranch: pick(rng, AGENCY_NAMES),
      optionIds,
      ...quote,
      status: 'confirmee',
      paymentStatus: rng() < 0.4 ? 'acompte' : rng() < 0.5 ? 'paye' : 'impaye',
      createdAt: addDays(start, -between(rng, 1, 40)),
      notes: '',
      checkout: null,
      checkin: null,
    })
  }

  /* --- Devis en attente --------------------------------------------- */
  for (let i = 0; i < 11; i++) {
    const start = addDays(today, between(rng, 2, 60))
    const days = pick(rng, [2, 3, 5, 7, 10, 14])
    const end = addDays(start, days)
    const vehicle = pick(rng, vehicles)
    const client = pick(rng, clients)
    const optionIds = pickN(rng, OPTIONS.map((o) => o.id), between(rng, 0, 2))
    const quote = computeQuote({
      dailyRate: vehicle.dailyRate,
      startDate: start,
      endDate: end,
      optionIds,
      kmIncluded: vehicle.kmIncluded,
    })
    reservations.push({
      id: uid('res'),
      ref: ref(),
      vehicleId: vehicle.id,
      clientId: client.id,
      startDate: start,
      endDate: end,
      pickupBranch: pick(rng, AGENCY_NAMES),
      returnBranch: pick(rng, AGENCY_NAMES),
      optionIds,
      ...quote,
      status: 'devis',
      paymentStatus: 'impaye',
      createdAt: addDays(today, -between(rng, 1, 12)),
      notes: 'Devis envoyé par e-mail — relance à J+3.',
      checkout: null,
      checkin: null,
    })
  }

  return reservations.sort((a, b) => b.startDate.localeCompare(a.startDate))
}

/* ============================ Entretien ============================ */

function buildMaintenance(rng, vehicles) {
  const today = todayISO()
  const rows = []

  vehicles.forEach((v, i) => {
    // Contrôle technique à venir
    rows.push({
      id: uid('mnt'),
      vehicleId: v.id,
      type: 'controle_technique',
      label: `Contrôle technique — ${v.plate}`,
      dueDate: v.technicalControlExpiry,
      date: null,
      mileage: null,
      cost: 78,
      garage: 'Auto Sécurité Aix',
      status: v.technicalControlExpiry < today ? 'retard' : 'planifie',
      notes: '',
    })

    // Assurance
    rows.push({
      id: uid('mnt'),
      vehicleId: v.id,
      type: 'assurance',
      label: `Renouvellement assurance flotte`,
      dueDate: v.insuranceExpiry,
      date: null,
      mileage: null,
      cost: Math.round(v.purchasePrice * 0.045),
      garage: 'AXA Flotte Pro',
      status: v.insuranceExpiry < today ? 'retard' : 'planifie',
      notes: '',
    })

    // Révision constructeur
    rows.push({
      id: uid('mnt'),
      vehicleId: v.id,
      type: 'revision',
      label: `Révision ${v.nextServiceKm - v.mileage > 0 ? `${(v.nextServiceKm - v.mileage).toLocaleString('fr-FR')} km restants` : 'échue'}`,
      dueDate: addDays(today, between(rng, -10, 150)),
      date: null,
      mileage: v.nextServiceKm,
      cost: between(rng, 180, 460),
      garage: `${v.brand} Aix Services`,
      status: v.mileage >= v.nextServiceKm ? 'retard' : 'planifie',
      notes: '',
    })

    // Interventions terminées dans le passé
    if (i % 3 === 0) {
      const d = addDays(today, -between(rng, 20, 160))
      rows.push({
        id: uid('mnt'),
        vehicleId: v.id,
        type: pick(rng, ['entretien', 'reparation', 'pneumatiques']),
        label: pick(rng, [
          'Vidange + filtres',
          'Remplacement plaquettes avant',
          'Remplacement 4 pneus',
          'Réparation impact pare-brise',
          'Batterie 12V remplacée',
          'Révision 60 000 km',
        ]),
        dueDate: d,
        date: d,
        mileage: Math.max(0, v.mileage - between(rng, 2000, 20000)),
        cost: between(rng, 90, 780),
        garage: pick(rng, ['Norauto Aix', 'Speedy Marseille', 'Garage du Cours', `${v.brand} Aix Services`]),
        status: 'termine',
        notes: '',
      })
    }

    // Un véhicule actuellement à l'atelier
    if (v.status === 'entretien') {
      rows.push({
        id: uid('mnt'),
        vehicleId: v.id,
        type: 'reparation',
        label: 'Embrayage — immobilisation atelier',
        dueDate: addDays(today, -2),
        date: addDays(today, -2),
        mileage: v.mileage,
        cost: 1240,
        garage: 'Garage du Cours',
        status: 'en_cours',
        notes: 'Pièce commandée, livraison prévue sous 48 h.',
      })
    }
  })

  return rows
}

/* ============================ Factures ============================= */

function buildInvoices(rng, reservations, clients, invoicesSeed) {
  const today = todayISO()
  let n = 0
  return reservations
    .filter((r) => r.status === 'terminee' && r.paymentStatus !== 'impaye')
    .map((r) => {
      n += 1
      const client = clients.find((c) => c.id === r.clientId)
      const issued = r.endDate
      const due = addDays(issued, client?.type === 'entreprise' ? 30 : 0)
      const late = due < today && rng() < 0.08
      return {
        id: uid('inv'),
        number: `FA-${issued.slice(0, 4)}-${`${n}`.padStart(4, '0')}`,
        reservationId: r.id,
        clientId: r.clientId,
        date: issued,
        dueDate: due,
        subtotal: r.subtotal,
        vat: r.vat,
        total: r.total,
        status: late ? 'en_retard' : rng() < 0.12 ? 'envoyee' : 'payee',
        paidAt: late ? null : addDays(issued, between(rng, 0, 12)),
        method: pick(rng, ['Carte bancaire', 'Virement', 'Espèces', 'Carte bancaire']),
        notes: '',
      }
    })
    .concat(invoicesSeed)
}

/* ============================ Assemblage =========================== */

export function buildSeedData() {
  const rng = mulberry32(20261221)
  const vehicles = buildVehicles(rng)
  const clients = buildClients(rng)
  const reservations = buildReservations(rng, vehicles, clients)
  const maintenance = buildMaintenance(rng, vehicles)

  // Une facture de groupe (compte pro, plusieurs locations) pour la démo
  const proClient = clients.find((c) => c.type === 'entreprise')
  const extras = proClient
    ? [
        {
          id: uid('inv'),
          number: `FA-${new Date().getFullYear()}-9001`,
          reservationId: null,
          clientId: proClient.id,
          date: addDays(todayISO(), -12),
          dueDate: addDays(todayISO(), 18),
          subtotal: 2140,
          vat: 428,
          total: 2568,
          status: 'envoyee',
          paidAt: null,
          method: 'Virement',
          notes: 'Facturation mensuelle groupée — 9 locations novembre.',
        },
      ]
    : []

  const invoices = buildInvoices(rng, reservations, clients, extras)

  return {
    version: 3,
    agency: AGENCY_PROFILE,
    branches: BRANCHES,
    vehicles,
    clients,
    reservations,
    maintenance,
    invoices,
    settings: {
      vatRate: 0.2,
      defaultKmPerDay: 250,
      defaultExtraKmRate: 0.28,
      currency: 'MAD',
      reminderDays: 3,
      autoInvoiceOnReturn: true,
      requireDeposit: true,
      agencies: AGENCY_NAMES,
    },
  }
}
