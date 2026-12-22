/* ------------------------------------------------------------------ *
 * AutoLoc — store applicatif
 * Contexte React + persistance localStorage. Aucune dépendance externe :
 * l'application fonctionne hors-ligne, tout est stocké côté navigateur.
 * ------------------------------------------------------------------ */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { buildSeedData } from '../lib/seed.js'
import { uid } from '../lib/utils.js'

const STORAGE_KEY = 'autoloc.crm.v4'
const AppContext = createContext(null)

const CAR_PHOTOS = [
  'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1525609004556-c46c7d6cf023?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1492144534655-ae79c964c7d7?auto=format&fit=crop&w=800&q=80',
]

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.vehicles)) {
        parsed.vehicles = parsed.vehicles.map((v, idx) => ({
          ...v,
          image: v.image || CAR_PHOTOS[idx % CAR_PHOTOS.length]
        }))
        return parsed
      }
    }
  } catch {
    /* données corrompues : on repart du jeu de démonstration */
  }
  const seeded = buildSeedData()
  seeded.vehicles = seeded.vehicles.map((v, idx) => ({
    ...v,
    image: v.image || CAR_PHOTOS[idx % CAR_PHOTOS.length]
  }))
  return seeded
}

export function AppProvider({ children }) {
  const [data, setData] = useState(loadState)
  const [toasts, setToasts] = useState([])

  /* ------------------------- Persistance ------------------------- */
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      /* quota dépassé : on continue en mémoire */
    }
  }, [data])

  /* --------------------------- Toasts ---------------------------- */
  const toast = useCallback((message, tone = 'success') => {
    const id = uid('t')
    setToasts((t) => [...t, { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  /* ------------------------- Collections ------------------------- */
  const collection = useCallback(
    (key) => ({
      add: (item) => {
        const created = { ...item, id: item.id ?? uid(key.slice(0, 3)) }
        setData((d) => ({ ...d, [key]: [created, ...d[key]] }))
        return created
      },
      update: (id, patch) => {
        setData((d) => ({
          ...d,
          [key]: d[key].map((x) => (x.id === id ? { ...x, ...(typeof patch === 'function' ? patch(x) : patch) } : x)),
        }))
      },
      remove: (id) => setData((d) => ({ ...d, [key]: d[key].filter((x) => x.id !== id) })),
    }),
    [],
  )

  const actions = useMemo(() => {
    const vehicles = collection('vehicles')
    const clients = collection('clients')
    const reservations = collection('reservations')
    const maintenance = collection('maintenance')
    const invoices = collection('invoices')

    return {
      /* --- Véhicules --- */
      addVehicle: (v) => {
        const created = vehicles.add({ status: 'disponible', notes: '', ...v })
        toast(`Véhicule ${created.plate} ajouté à la flotte`)
        return created
      },
      updateVehicle: (id, patch) => vehicles.update(id, patch),
      deleteVehicle: (id) =>
        setData((d) => {
          if (d.reservations.some((r) => r.vehicleId === id && ['confirmee', 'en_cours'].includes(r.status))) {
            toast('Suppression impossible : le véhicule a des réservations actives', 'error')
            return d
          }
          return {
            ...d,
            vehicles: d.vehicles.filter((v) => v.id !== id),
            maintenance: d.maintenance.filter((m) => m.vehicleId !== id),
          }
        }),

      /* --- Clients --- */
      addClient: (c) => {
        const created = clients.add({ type: 'particulier', blacklisted: false, tags: [], notes: '', ...c })
        toast(`Client ${created.firstName} ${created.lastName} créé`)
        return created
      },
      updateClient: (id, patch) => clients.update(id, patch),
      deleteClient: (id) =>
        setData((d) => {
          if (d.reservations.some((r) => r.clientId === id && ['confirmee', 'en_cours'].includes(r.status))) {
            toast('Suppression impossible : le client a des réservations actives', 'error')
            return d
          }
          return { ...d, clients: d.clients.filter((c) => c.id !== id) }
        }),
      toggleBlacklist: (id) =>
        setData((d) => ({
          ...d,
          clients: d.clients.map((c) => (c.id === id ? { ...c, blacklisted: !c.blacklisted } : c)),
        })),

      /* --- Réservations --- */
      addReservation: (r) => {
        const created = reservations.add(r)
        toast(`Réservation ${created.ref} enregistrée`)
        return created
      },
      updateReservation: (id, patch) => {
        reservations.update(id, patch)
        toast('Réservation mise à jour')
      },
      deleteReservation: (id) => {
        reservations.remove(id)
        toast('Réservation supprimée', 'warn')
      },
      setReservationStatus: (id, status) => {
        reservations.update(id, { status })
        toast(`Statut mis à jour`)
      },

      /* --- Entretien --- */
      addMaintenance: (m) => {
        const created = maintenance.add(m)
        toast('Intervention planifiée')
        return created
      },
      updateMaintenance: (id, patch) => maintenance.update(id, patch),
      deleteMaintenance: (id) => maintenance.remove(id),

      /* --- Factures --- */
      addInvoice: (i) => {
        const created = invoices.add(i)
        toast(`Facture ${created.number} créée`)
        return created
      },
      updateInvoice: (id, patch) => invoices.update(id, patch),
      deleteInvoice: (id) => invoices.remove(id),

      /* --- Réglages --- */
      updateSettings: (patch) => setData((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      updateAgency: (patch) => setData((d) => ({ ...d, agency: { ...d.agency, ...patch } })),

      /* --- Données --- */
      resetDemoData: () => {
        setData(buildSeedData())
        toast('Jeu de démonstration rechargé')
      },
      clearAll: () => {
        setData((d) => ({ ...d, vehicles: [], clients: [], reservations: [], maintenance: [], invoices: [] }))
        toast('Toutes les données ont été effacées', 'warn')
      },
      importData: (json) => {
        try {
          const parsed = typeof json === 'string' ? JSON.parse(json) : json
          if (!parsed?.vehicles || !parsed?.clients) throw new Error('format')
          setData({ ...buildSeedData(), ...parsed, version: 3 })
          toast('Données importées avec succès')
          return true
        } catch {
          toast("Fichier illisible : format JSON AutoLoc attendu", 'error')
          return false
        }
      },
    }
  }, [collection, toast])

  const value = useMemo(() => ({ data, actions, toasts, toast, dismissToast }), [data, actions, toasts, toast, dismissToast])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp doit être utilisé dans <AppProvider>')
  return ctx
}

/* ------------------------- Sélecteurs ---------------------------- */

export function useLookups() {
  const { data } = useApp()
  return useMemo(() => {
    const vehicleById = Object.fromEntries(data.vehicles.map((v) => [v.id, v]))
    const clientById = Object.fromEntries(data.clients.map((c) => [c.id, c]))
    const clientName = (id) => {
      const c = clientById[id]
      if (!c) return 'Client supprimé'
      return c.type === 'entreprise' ? c.company || `${c.firstName} ${c.lastName}` : `${c.firstName} ${c.lastName}`
    }
    const vehicleName = (id) => {
      const v = vehicleById[id]
      return v ? `${v.brand} ${v.model}` : 'Véhicule supprimé'
    }
    return { vehicleById, clientById, clientName, vehicleName }
  }, [data])
}
