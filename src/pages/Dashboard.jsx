/* ------------------------------------------------------------------ *
 * AutoLoc — Tableau de bord
 * ------------------------------------------------------------------ */

import { useMemo } from 'react'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgeEuro,
  CalendarCheck,
  CalendarClock,
  Car,
  CircleDollarSign,
  Gauge as GaugeIcon,
  KeyRound,
  ShieldCheck,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react'
import { Badge, Button, Card, CardHeader, EmptyState, ProgressBar, Table, Tr, Td, Th, Avatar, InfoNote } from '../components/ui.jsx'
import { Donut, Gauge, RevenueBars } from '../components/Charts.jsx'
import { useApp, useLookups } from '../store/AppStore.jsx'
import {
  PAYMENT_STATUS,
  RESERVATION_STATUS,
  VEHICLE_STATUS,
  effectiveVehicleStatus,
  monthlySeries,
  occupancyRate,
  revenueOf,
  revenuePerDay,
  topClients,
  topVehicles,
  vehicleAlerts,
} from '../lib/domain.js'
import { addDays, dateFR, dateShort, daysBetween, eur, eurRound, monthKey, nf, pct, relativeDays, rentalDays, todayISO, dh, dhRound } from '../lib/utils.js'

export default function Dashboard({ onNavigate, onSelect, onNewReservation }) {
  const { data } = useApp()
  const { clientName, vehicleName } = useLookups()
  const today = todayISO()

  /* ------------------------- Indicateurs ------------------------- */
  const kpi = useMemo(() => {
    const monthStart = `${monthKey(today)}-01`
    const monthEnd = addDays(`${monthKey(addDays(today, 32))}-01`, -1)
    const prevRef = addDays(monthStart, -1)
    const prevStart = `${monthKey(prevRef)}-01`
    const prevEnd = addDays(monthStart, -1)

    const inRange = (r, a, b) => r.startDate >= a && r.startDate <= b
    const thisMonth = data.reservations.filter((r) => inRange(r, monthStart, monthEnd))
    const lastMonth = data.reservations.filter((r) => inRange(r, prevStart, prevEnd))

    const caMonth = revenueOf(thisMonth)
    const caPrev = revenueOf(lastMonth)
    const delta = caPrev ? (caMonth - caPrev) / caPrev : null

    const active = data.reservations.filter((r) => r.status === 'en_cours')
    const upcoming = data.reservations.filter((r) => r.status === 'confirmee' && r.startDate > today)
    const fleet = data.vehicles.length
    const available = data.vehicles.filter((v) => effectiveVehicleStatus(v, data.reservations) === 'disponible').length
    const inShop = data.vehicles.filter((v) => ['entretien', 'hors_service'].includes(v.status)).length

    const monthOcc = occupancyRate(data.vehicles, data.reservations, monthStart, monthEnd)
    const prevOcc = occupancyRate(data.vehicles, data.reservations, prevStart, prevEnd)

    const unpaid = data.reservations
      .filter((r) => r.paymentStatus === 'impaye' && ['confirmee', 'en_cours', 'terminee'].includes(r.status))
      .reduce((t, r) => t + (r.total ?? 0), 0)

    const series = monthlySeries(data.reservations, 6)
    const avgBasket = thisMonth.length ? revenueOf(thisMonth) / thisMonth.length : 0

    return {
      caMonth, caPrev, delta, active, upcoming, fleet, available, inShop,
      monthOcc, prevOcc, unpaid, series, avgBasket,
      thisMonthCount: thisMonth.length,
      lastMonthCount: lastMonth.length,
    }
  }, [data, today])

  /* --------------------- Départs & retours du jour ---------------- */
  const movements = useMemo(() => {
    const departures = data.reservations
      .filter((r) => r.startDate === today && ['confirmee', 'en_cours'].includes(r.status))
      .sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''))
    const returns = data.reservations
      .filter((r) => r.endDate === today && ['confirmee', 'en_cours'].includes(r.status))
      .sort((a, b) => (a.endTime ?? '').localeCompare(b.endTime ?? ''))
    const late = data.reservations
      .filter((r) => r.status === 'en_cours' && r.endDate < today)
      .sort((a, b) => a.endDate.localeCompare(b.endDate))
    return { departures, returns, late }
  }, [data.reservations, today])

  const alerts = useMemo(
    () =>
      data.vehicles
        .flatMap((v) => vehicleAlerts(v).map((a) => ({ ...a, vehicle: v })))
        .sort((a, b) => ({ critique: 0, urgent: 1, attention: 2 }[a.level] - { critique: 0, urgent: 1, attention: 2 }[b.level]))
        .slice(0, 6),
    [data.vehicles],
  )

  const segments = useMemo(() => {
    const colors = {
      devis: 'var(--color-border-medium)',
      confirmee: 'var(--color-violet-500)',
      en_cours: 'var(--color-primary-500)',
      terminee: 'var(--color-success-500)',
      annulee: 'var(--color-danger-500)',
    }
    return Object.entries(RESERVATION_STATUS).map(([key, meta]) => ({
      label: meta.label,
      value: data.reservations.filter((r) => r.status === key).length,
      color: colors[key],
    }))
  }, [data.reservations])

  const bestClients = useMemo(() => topClients(data.clients, data.reservations, 5), [data])
  const bestVehicles = useMemo(() => topVehicles(data.vehicles, data.reservations, 5), [data])

  return (
    <div className="space-y-5 max-w-[1500px]">
      {/* ============================= KPI ============================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          icon={BadgeEuro}
          label="CA du mois"
          value={dhRound(kpi.caMonth)}
          sub={`${kpi.thisMonthCount} locations · panier ${dhRound(kpi.avgBasket)}`}
          delta={kpi.delta}
          tone="primary"
        />
        <StatCard
          icon={CalendarCheck}
          label="Locations en cours"
          value={nf(kpi.active.length)}
          sub={`${kpi.upcoming.length} départs à venir`}
          tone="violet"
          onClick={() => onNavigate('reservations')}
        />
        <StatCard
          icon={Car}
          label="Véhicules disponibles"
          value={`${kpi.available} / ${kpi.fleet}`}
          sub={`${kpi.inShop} immobilisé${kpi.inShop > 1 ? 's' : ''} (atelier, hors service)`}
          tone="success"
          onClick={() => onNavigate('vehicles')}
        />
        <StatCard
          icon={CircleDollarSign}
          label="Encours à recouvrer"
          value={dhRound(kpi.unpaid)}
          sub="Réservations non réglées"
          tone={kpi.unpaid > 0 ? 'warning' : 'success'}
          onClick={() => onNavigate('invoices')}
        />
      </div>

      {/* ==================== Revenus + Occupation ==================== */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.65fr_1fr] gap-4">
        <Card>
          <CardHeader
            icon={TrendingUp}
            title="Chiffre d'affaires locatif"
            subtitle="6 derniers mois — montants HT facturés"
            action={
              <div className="text-right">
                <div className="font-display text-lg font-bold text-[var(--color-text-primary)] tnum">{dhRound(revenueOf(data.reservations.filter((r) => r.startDate >= addDays(today, -180))))}</div>
                <div className="text-[11px] text-[var(--color-text-muted)]">cumul 6 mois</div>
              </div>
            }
          />
          <div className="mt-5">
            <RevenueBars data={kpi.series} />
          </div>
        </Card>

        <Card>
          <CardHeader icon={GaugeIcon} title="Taux d'occupation" subtitle="Part de la flotte louée sur le mois" />
          <div className="mt-5 flex items-center justify-around gap-4">
            <Gauge
              value={kpi.monthOcc}
              label="Ce mois-ci"
              sublabel={`${pct(kpi.monthOcc)} de la flotte`}
            />
            <div className="text-center">
              <div className="font-display text-xl font-bold text-[var(--color-text-muted)] tnum">{pct(kpi.prevOcc)}</div>
              <div className="text-[11.5px] text-[var(--color-text-muted)] mt-1">mois précédent</div>
              <div className="mt-2">
                {kpi.monthOcc >= kpi.prevOcc ? (
                  <Badge className="badge-success badge-sm">
                    <ArrowUpRight className="size-3" strokeWidth={2} /> +{pct(kpi.monthOcc - kpi.prevOcc)}
                  </Badge>
                ) : (
                  <Badge className="badge-danger badge-sm">
                    <ArrowDownRight className="size-3" strokeWidth={2} /> {pct(kpi.monthOcc - kpi.prevOcc)}
                  </Badge>
                )}
              </div>
            </div>
          </div>
          <div className="mt-5 pt-4 border-t border-[var(--color-border-light)]">
            <Donut
              segments={segments.filter((s) => s.value > 0)}
              centerLabel="contrats"
              centerValue={nf(data.reservations.length)}
              size={116}
              thickness={13}
            />
          </div>
        </Card>
      </div>

      {/* ================ Mouvements du jour + alertes ================ */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card padded={false} className="xl:col-span-2">
          <div className="px-5 pt-5">
            <CardHeader
              icon={KeyRound}
              title="Mouvements du jour"
              subtitle={dateFR(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              action={
                <Button size="sm" variant="outline" iconRight={ArrowRight} onClick={() => onNavigate('planning')}>
                  Planning
                </Button>
              }
            />
          </div>

          {movements.departures.length === 0 && movements.returns.length === 0 && movements.late.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="Aucun mouvement aujourd'hui"
              message="Ni départ ni retour de véhicule n'est planifié pour cette journée."
            />
          ) : (
            <div className="mt-4">
              {movements.late.length > 0 && (
                <div className="px-5 pb-3">
                  <InfoNote tone="danger" icon={AlertTriangle}>
                    <strong>{movements.late.length} retour(s) en retard</strong> — {movements.late.map((r) => r.ref).join(', ')}
                  </InfoNote>
                </div>
              )}
              <div className="table-container">
                <Table>
                  <thead>
                    <tr>
                      <Th>Type</Th>
                      <Th>Heure</Th>
                      <Th>Client</Th>
                      <Th>Véhicule</Th>
                      <Th>Agence</Th>
                      <Th className="align-right">Montant</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.departures.map((r) => (
                      <MovementRow key={r.id} type="depart" r={r} clientName={clientName} vehicleName={vehicleName} onSelect={onSelect} />
                    ))}
                    {movements.returns.map((r) => (
                      <MovementRow key={r.id} type="retour" r={r} clientName={clientName} vehicleName={vehicleName} onSelect={onSelect} />
                    ))}
                  </tbody>
                </Table>
              </div>
            </div>
          )}
        </Card>

        <Card padded={false}>
          <div className="px-5 pt-5">
            <CardHeader
              icon={ShieldCheck}
              title="Conformité & atelier"
              subtitle={`${alerts.length} point(s) à traiter`}
              action={
                <Button size="sm" variant="ghost" onClick={() => onNavigate('maintenance')}>
                  Tout voir
                </Button>
              }
            />
          </div>
          <ul className="mt-4 divide-y divide-[var(--color-border-light)]">
            {alerts.length === 0 && (
              <li className="px-5 py-8 text-center text-[13px] text-[var(--color-text-muted)]">Aucune échéance dans les 30 jours.</li>
            )}
            {alerts.map((a, i) => (
              <li key={i} className="px-5 py-3 flex items-start gap-3">
                <span
                  className={`mt-1 size-1.5 rounded-full shrink-0 ${
                    a.level === 'critique' ? 'bg-[var(--color-danger-500)]' : a.level === 'urgent' ? 'bg-[var(--color-primary-500)]' : 'bg-[var(--color-warning-500)]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[var(--color-text-secondary)] bg-[var(--color-bg-subtle)] px-1.5 py-0.5 rounded border border-[var(--color-border-light)] shrink-0">
                      {a.vehicle.plate}
                    </span>
                    <span className="text-[13px] text-[var(--color-text-primary)] truncate">{a.label}</span>
                  </div>
                  <p className="text-[11.5px] text-[var(--color-text-muted)] mt-0.5">
                    {a.days == null
                      ? a.detail
                      : a.days < 0
                        ? `Expiré depuis ${Math.abs(a.days)} jours`
                        : `Échéance ${relativeDays(a.date)}`}
                  </p>
                </div>
                <Badge className={`badge-dot badge-sm ${a.level === 'critique' ? 'badge-danger' : a.level === 'urgent' ? 'badge-primary' : 'badge-warning'}`}>
                  {a.level}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* =================== Top clients / véhicules ================== */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card padded={false}>
          <div className="px-5 pt-5">
            <CardHeader icon={Users} title="Meilleurs clients" subtitle="Chiffre d'affaires cumulé (HT)" />
          </div>
          <ul className="mt-4 divide-y divide-[var(--color-border-light)]">
            {bestClients.map(({ client, revenue, count }) => {
              const max = bestClients[0]?.revenue || 1
              return (
                <li key={client.id}>
                  <button
                    type="button"
                    onClick={() => onSelect('client', client.id)}
                    className="w-full px-5 py-3 flex items-center gap-3 hover:bg-[var(--color-bg-subtle)] transition-colors text-left"
                  >
                    <Avatar
                      first={client.firstName}
                      last={client.lastName}
                      tone={client.type === 'entreprise' ? 'violet' : 'primary'}
                      size="sm"
                      square={client.type === 'entreprise'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-medium text-[var(--color-text-primary)] truncate">
                        {client.type === 'entreprise' ? client.company : `${client.firstName} ${client.lastName}`}
                      </div>
                      <div className="mt-1.5">
                        <ProgressBar value={revenue / max} tone={client.type === 'entreprise' ? 'violet' : 'primary'} />
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[13.5px] font-semibold text-[var(--color-text-primary)] tnum">{dhRound(revenue)}</div>
                      <div className="text-[11px] text-[var(--color-text-muted)]">{count} location{count > 1 ? 's' : ''}</div>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>

        <Card padded={false}>
          <div className="px-5 pt-5">
            <CardHeader icon={Car} title="Véhicules les plus rentables" subtitle="Revenu généré et rendement journalier" />
          </div>
          <div className="table-container">
            <Table>
              <thead>
                <tr>
                  <Th>Véhicule</Th>
                  <Th className="align-center">Locations</Th>
                  <Th className="align-center">Jours</Th>
                  <Th className="align-right">Revenu HT</Th>
                  <Th className="align-right">DH/jour</Th>
                </tr>
              </thead>
              <tbody>
                {bestVehicles.map(({ vehicle, revenue, count, days }) => (
                  <Tr key={vehicle.id} onClick={() => onSelect('vehicle', vehicle.id)}>
                    <Td>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-[10.5px] font-semibold text-[var(--color-text-secondary)] bg-[var(--color-bg-subtle)] px-1.5 py-0.5 rounded border border-[var(--color-border-light)] shrink-0">
                          {vehicle.plate}
                        </span>
                        <span className="text-[13px] text-[var(--color-text-primary)] truncate">
                          {vehicle.brand} {vehicle.model}
                        </span>
                      </div>
                    </Td>
                    <Td className="align-center tnum">{count}</Td>
                    <Td className="align-center tnum text-[var(--color-text-muted)]">{days}</Td>
                    <Td className="align-right font-semibold text-[var(--color-text-primary)] tnum">{dhRound(revenue)}</Td>
                    <Td className="align-right tnum">
                      <Badge className={`badge-sm ${revenuePerDay(vehicle, data.reservations) >= vehicle.dailyRate * 0.75 ? 'badge-success' : 'badge-warning'}`}>
                        {dhRound(revenuePerDay(vehicle, data.reservations))}
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </Card>
      </div>
    </div>
  )
}

/* ============================ Sous-composants ============================ */

export function StatCard({ icon: Icon, label, value, sub, delta, tone = 'primary', onClick }) {
  const toneClasses = {
    primary: 'bg-[var(--color-primary-50)] text-[var(--color-primary-600)]',
    success: 'bg-[var(--color-success-50)] text-[var(--color-success-600)]',
    violet: 'bg-[var(--color-violet-50)] text-[var(--color-violet-600)]',
    warning: 'bg-[var(--color-warning-50)] text-[var(--color-warning-600)]',
    danger: 'bg-[var(--color-danger-50)] text-[var(--color-danger-600)]',
  }[tone]

  const Tag = onClick ? 'button' : 'div'

  return (
    <Tag
      onClick={onClick}
      className={`kpi-card text-left transition-all ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`kpi-icon ${toneClasses}`}>
          <Icon className="size-4.5" strokeWidth={2.2} />
        </span>
        {delta != null && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tnum ${delta >= 0 ? 'bg-[var(--color-success-50)] text-[var(--color-success-700)]' : 'bg-[var(--color-danger-50)] text-[var(--color-danger-700)]'}`}
          >
            {delta >= 0 ? <ArrowUpRight className="size-3" strokeWidth={2.2} /> : <ArrowDownRight className="size-3" strokeWidth={2.2} />}
            {pct(Math.abs(delta))}
          </span>
        )}
      </div>
      <div className="kpi-content">
        <div className="kpi-label">{label}</div>
        <div className="kpi-value">{value}</div>
        {sub && <div className="kpi-sub">{sub}</div>}
      </div>
    </Tag>
  )
}

function MovementRow({ type, r, clientName, vehicleName, onSelect }) {
  const isDepart = type === 'depart'
  return (
    <Tr onClick={() => onSelect('reservation', r.id)}>
      <Td>
        <Badge className={`badge-sm badge-dot ${isDepart ? 'badge-primary' : 'badge-success'}`}>
          {isDepart ? 'Départ' : 'Retour'}
        </Badge>
      </Td>
      <Td className="tnum font-medium text-[var(--color-text-primary)]">{isDepart ? r.startTime ?? '09:00' : r.endTime ?? '09:00'}</Td>
      <Td>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] text-[var(--color-text-primary)] truncate">{clientName(r.clientId)}</span>
          {r.paymentStatus === 'impaye' && <Badge className="badge-danger badge-sm">Impayé</Badge>}
        </div>
      </Td>
      <Td className="text-[13px] text-[var(--color-text-secondary)]">{vehicleName(r.vehicleId)}</Td>
      <Td className="text-[12.5px] text-[var(--color-text-muted)]">{isDepart ? r.pickupBranch : r.returnBranch}</Td>
      <Td className="align-right font-semibold text-[var(--color-text-primary)] tnum">{dhRound(r.total)}</Td>
    </Tr>
  )
}