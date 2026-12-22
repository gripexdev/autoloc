/* ------------------------------------------------------------------ *
 * AutoLoc — CRM de location de véhicules
 * Point d'entrée : routage interne, état de navigation, notifications.
 * ------------------------------------------------------------------ */

import { useCallback, useState } from 'react'
import Layout from './components/Layout.jsx'
import ReservationForm from './components/ReservationForm.jsx'
import { ToastStack } from './components/ui.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Reservations from './pages/Reservations.jsx'
import Planning from './pages/Planning.jsx'
import Vehicles from './pages/Vehicles.jsx'
import Maintenance from './pages/Maintenance.jsx'
import Clients from './pages/Clients.jsx'
import Invoices from './pages/Invoices.jsx'
import Settings from './pages/Settings.jsx'
import ClientPortal from './pages/ClientPortal.jsx'
import { AppProvider, useApp } from './store/AppStore.jsx'

function Workspace() {
  const { toasts, dismissToast } = useApp()
  const [page, setPage] = useState('client-portal') // Démarrer directement sur le portail public ou gérer par mode
  const [focus, setFocus] = useState(null)
  const [quickOpen, setQuickOpen] = useState(false)
  const [mode, setMode] = useState('public') // 'public' ou 'crm'

  const navigate = useCallback((next) => {
    setPage(next)
    setFocus(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const selectEntity = useCallback(
    (type, id) => {
      const target = { reservation: 'reservations', vehicle: 'vehicles', client: 'clients', invoice: 'invoices' }[type]
      if (!target) return
      setPage(target)
      setFocus({ type, id, token: Date.now() })
      setMode('crm')
    },
    [],
  )

  const openReservation = useCallback((id) => selectEntity('reservation', id), [selectEntity])
  const clearFocus = useCallback(() => setFocus(null), [])

  const focusedId = (type) => (focus?.type === type ? focus.id : null)

  // Si le mode est public, on affiche uniquement le portail client (catalogue, voitures, prix)
  if (mode === 'public') {
    return (
      <>
        <ClientPortal
          onSwitchToAdmin={() => setMode('crm')}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    )
  }

  // Mode CRM interne de gestion
  return (
    <>
      <div className="bg-ink-950 text-white px-4 py-2 flex items-center justify-between text-xs no-print border-b border-ink-800">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-signal-400">AutoLoc CRM Interne</span>
          <span className="text-ink-500">|</span>
          <span className="text-ink-300">Gestion agence & flotte (Maroc)</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMode('public')}
            className="px-3 py-1 rounded bg-signal-500 hover:bg-signal-600 text-white font-medium transition-colors shadow-sm"
          >
            🌐 Voir le Site / Portail Public (Clients)
          </button>
        </div>
      </div>

      <Layout
        page={page}
        onNavigate={navigate}
        onSelect={selectEntity}
        onQuickAction={() => setQuickOpen(true)}
      >
        {page === 'dashboard' && (
          <Dashboard onNavigate={navigate} onSelect={selectEntity} onNewReservation={() => setQuickOpen(true)} />
        )}

        {page === 'reservations' && <Reservations focusId={focusedId('reservation')} onClearFocus={clearFocus} />}

        {page === 'planning' && <Planning onOpenReservation={openReservation} />}

        {page === 'vehicles' && <Vehicles focusId={focusedId('vehicle')} onClearFocus={clearFocus} />}

        {page === 'maintenance' && <Maintenance focusId={focusedId('vehicle')} onClearFocus={clearFocus} />}

        {page === 'clients' && (
          <Clients
            focusId={focusedId('client')}
            onClearFocus={clearFocus}
            onOpenReservation={openReservation}
          />
        )}

        {page === 'invoices' && <Invoices focusId={focusedId('invoice')} onClearFocus={clearFocus} />}

        {page === 'settings' && <Settings />}
      </Layout>

      {/* Création rapide d'une réservation depuis n'importe quel écran */}
      <ReservationForm open={quickOpen} onClose={() => setQuickOpen(false)} />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Workspace />
    </AppProvider>
  )
}
