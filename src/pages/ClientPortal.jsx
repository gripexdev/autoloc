/* ------------------------------------------------------------------ *
 * AutoLoc — Portail Public Client (Catalogue, Tarifs DH, Réservation)
 * ------------------------------------------------------------------ */

import { useState } from 'react'
import { Car, Calendar, Shield, Phone, MapPin, CheckCircle, ArrowRight, Sparkles, Filter, X, ChevronRight } from 'lucide-react'
import { useApp } from '../store/AppStore.jsx'
import { dh, dateFR } from '../lib/utils.js'
import { Field, Input, Button } from '../components/ui.jsx'

export default function ClientPortal({ onBack, onSwitchToAdmin }) {
  const adminHandler = onBack || onSwitchToAdmin;
  const { data, actions, addToast } = useApp()
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [selectedVehicle, setSelectedVehicle] = useState(null)

  // Formulaire de réservation rapide
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [clientName, setClientName] = useState('')
  const [clientPhone, setClientPhone] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [success, setSuccess] = useState(false)

  const vehicles = data.vehicles.filter(v => v.status === 'disponible')

  const categories = [
    { id: 'all', label: 'Toutes les catégories' },
    { id: 'citadine', label: 'Citadines' },
    { id: 'berline', label: 'Berlines' },
    { id: 'suv', label: 'SUV & 4x4' },
    { id: 'luxe', label: 'Luxe' }
  ]

  const filteredVehicles = selectedCategory === 'all'
    ? vehicles
    : vehicles.filter(v => v.category?.toLowerCase() === selectedCategory || (selectedCategory === 'citadine' && ['clio', 'i20', 'fabia', 'picanto'].some(m => v.model.toLowerCase().includes(m))))

  const handleBooking = (e) => {
    e.preventDefault()
    if (!startDate || !endDate || !clientName || !clientPhone) {
      addToast('Veuillez remplir tous les champs obligatoires', 'error')
      return
    }

    const newClient = {
      id: 'c_' + Date.now(),
      type: 'particulier',
      firstName: clientName.split(' ')[0] || clientName,
      lastName: clientName.split(' ').slice(1).join(' ') || 'Client',
      phone: clientPhone,
      email: clientEmail || 'client@autoloc.ma',
      cin: 'AB' + Math.floor(100000 + Math.random() * 900000),
      city: data.agency.city,
      createdAt: new Date().toISOString()
    }

    const start = new Date(startDate)
    const end = new Date(endDate)
    const days = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)))
    const dailyRate = selectedVehicle.dailyRate || 350
    const total = days * dailyRate

    const newReservation = {
      id: 'res_' + Date.now(),
      ref: 'LOC-' + Math.floor(1000 + Math.random() * 9000),
      clientId: newClient.id,
      vehicleId: selectedVehicle.id,
      startDate,
      endDate,
      status: 'confirmee',
      total,
      paid: 0,
      agency: data.agency.name,
      createdAt: new Date().toISOString()
    }

    actions.addClient(newClient)
    actions.addReservation(newReservation)
    addToast('Réservation enregistrée avec succès !', 'success')
    setSuccess(true)
  }

  return (
    <div className="min-h-screen bg-white text-ink-900 flex flex-col font-sans selection:bg-signal-500/20">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-line">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-ink-950 text-white">
              <Car className="size-5" />
            </span>
            <div className="flex flex-col">
              <h1 className="font-display text-xl font-bold tracking-tight text-ink-950">AutoLoc</h1>
              <span className="text-[10px] font-bold uppercase tracking-widest text-ink-400">Maroc Premium</span>
            </div>
          </div>

          <nav className="flex items-center gap-8">
            <div className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-600">
                <a href="#catalogue" className="hover:text-ink-950 transition-colors">Catalogue</a>
                <a href="#" className="hover:text-ink-950 transition-colors">Notre service</a>
            </div>
            {adminHandler && (
              <button
                type="button"
                onClick={adminHandler}
                className="px-5 py-2.5 rounded-xl bg-ink-950 hover:bg-ink-800 text-xs font-bold text-white transition-all shadow-sm flex items-center gap-2"
              >
                <span>Accès CRM</span>
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Section - Redesigned for Premium Automotive Impact */}
      <section className="relative bg-ink-950 text-white py-24 px-6 overflow-hidden">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white border border-white/10 text-[10px] font-bold uppercase tracking-widest">
              <Sparkles className="size-3 text-signal-500" /> Location de prestige
            </div>
            <h2 className="text-6xl lg:text-7xl font-display font-black tracking-tighter leading-[0.9]">
              L'excellence sur <span className="text-signal-500">toutes les routes</span>.
            </h2>
            <p className="text-lg text-ink-300 max-w-md leading-relaxed">
              Découvrez notre sélection de véhicules premium à {data.agency.city}. Transparence totale, service d'exception.
            </p>
            <div className="flex items-center gap-4 pt-4">
              <a href="#catalogue" className="px-8 py-4 rounded-xl bg-signal-500 text-white font-bold text-sm hover:bg-signal-600 transition-all shadow-lg shadow-signal-500/20">
                Réserver mon véhicule
              </a>
            </div>
          </div>
          <div className="relative aspect-[16/10] bg-ink-900 rounded-3xl overflow-hidden shadow-2xl border border-white/10">
              <img src="https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=1200&q=90" alt="Premium Car" className="w-full h-full object-cover"/>
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="py-20 px-6 bg-primary-50">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { icon: Shield, title: 'Assurance complète', desc: 'Sérénité totale avec nos formules tout risque.' },
            { icon: CheckCircle, title: 'Kilométrage illimité', desc: 'Liberté de mouvement sans aucun surcoût.' },
            { icon: Car, title: 'Flotte premium', desc: 'Des modèles récents, rigoureusement entretenus.' }
          ].map((item, i) => (
            <div key={i} className="bg-white p-8 rounded-3xl border border-line flex flex-col gap-4">
              <div className="size-12 rounded-full bg-signal-50 flex items-center justify-center shrink-0">
                <item.icon className="size-6 text-signal-500" />
              </div>
              <h4 className="font-display font-bold text-ink-950 text-lg">{item.title}</h4>
              <p className="text-sm text-ink-500 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Catalogue */}
      <main id="catalogue" className="max-w-7xl mx-auto px-6 py-20 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-16">
          <div>
            <h3 className="text-4xl font-display font-bold text-ink-950 mb-3">Notre Collection</h3>
            <p className="text-ink-500">Chaque trajet mérite le confort d'un véhicule d'exception.</p>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 scroll-thin">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-ink-950 text-white'
                    : 'bg-white border border-line text-ink-600 hover:border-ink-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredVehicles.map((v) => (
            <article key={v.id} className="group bg-white rounded-3xl border border-line overflow-hidden hover:border-signal-200 transition-all duration-500 flex flex-col">
              <div className="h-72 bg-primary-50 relative overflow-hidden">
                <img
                  src={v.image || 'https://images.unsplash.com/photo-1542282088-fe84dd078043?auto=format&fit=crop&w=800&q=80'}
                  alt={v.model}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute top-6 left-6 px-4 py-1.5 rounded-full bg-white/90 backdrop-blur-sm text-[10px] font-bold uppercase tracking-widest text-ink-950 shadow-sm border border-white">
                  {v.category}
                </div>
              </div>

              <div className="p-8 flex-1 flex flex-col space-y-6">
                <div>
                  <h4 className="text-2xl font-display font-bold text-ink-950">{v.model}</h4>
                  <span className="text-sm font-medium text-ink-400">{v.brand}</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-2 text-sm text-ink-600 font-medium">
                    <Calendar className="size-4 text-signal-500" /> {v.year}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-ink-600 font-medium">
                    <Car className="size-4 text-signal-500" /> {v.transmission}
                  </div>
                </div>

                <div className="mt-auto pt-6 border-t border-line flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-ink-400">Tarif / jour</span>
                    <span className="text-3xl font-display font-black text-ink-950 tnum">{dh(v.dailyRate)}</span>
                  </div>
                  <button
                    onClick={() => { setSelectedVehicle(v); setSuccess(false) }}
                    className="px-6 py-4 rounded-xl bg-white border-2 border-ink-950 text-ink-950 font-bold text-sm hover:bg-ink-950 hover:text-white transition-all active:scale-95 flex items-center gap-2"
                  >
                    Réserver <ChevronRight className="size-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-ink-950 text-white py-20 px-6">
        <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-12 text-sm">
            <div className="space-y-4">
                <h5 className="font-display font-bold text-xl">AutoLoc</h5>
                <p className="text-ink-400 leading-relaxed max-w-xs">Le partenaire de référence pour votre location de voiture premium au Maroc.</p>
            </div>
            <div className="space-y-4">
                <h5 className="font-bold uppercase tracking-widest text-xs text-ink-500">Contact</h5>
                <p className="text-ink-300">{data.agency.address}<br/>{data.agency.city}</p>
                <p className="text-signal-500 font-bold">{data.agency.phone}</p>
            </div>
            <div className="space-y-4">
                <h5 className="font-bold uppercase tracking-widest text-xs text-ink-500">Service</h5>
                <p className="text-ink-400">Assistance 24/7</p>
                <p className="text-ink-400">Réservation sécurisée</p>
            </div>
        </div>
      </footer>

      {/* Reservation Modal */}
      {selectedVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/80 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl anim-pop">
             {success ? (
               <div className="text-center space-y-4">
                 <div className="size-16 rounded-full bg-jade-50 text-jade-600 flex items-center justify-center mx-auto mb-6">
                    <CheckCircle className="size-8" />
                 </div>
                 <h3 className="text-2xl font-bold font-display">Réservation confirmée !</h3>
                 <p className="text-ink-500">Nous vous contacterons rapidement pour finaliser les détails.</p>
                 <Button variant="accent" className="w-full" onClick={() => setSelectedVehicle(null)}>
                   Fermer
                 </Button>
               </div>
             ) : (
                <form onSubmit={handleBooking} className="space-y-6">
                    <div className="flex items-center justify-between">
                        <h3 className="text-2xl font-bold font-display">Réserver <span className="text-signal-500">{selectedVehicle.model}</span></h3>
                        <button type="button" onClick={() => setSelectedVehicle(null)} className="text-ink-400 hover:text-ink-900"><X className="size-6"/></button>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                         <Field label="Date début" required>
                           <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-10" />
                         </Field>
                         <Field label="Date fin" required>
                           <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-10" />
                         </Field>
                    </div>
                    <Field label="Nom" required>
                      <Input placeholder="John Doe" value={clientName} onChange={(e) => setClientName(e.target.value)} className="h-10" />
                    </Field>
                    <Field label="Téléphone" required>
                      <Input type="tel" placeholder="06 00 00 00 00" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} className="h-10" />
                    </Field>
                    <Button variant="accent" className="w-full" type="submit">
                      Confirmer
                    </Button>
                </form>
             )}
          </div>
        </div>
      )}
    </div>
  )
}
