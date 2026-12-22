/* ------------------------------------------------------------------ *
 * AutoLoc — Paramètres : agence, tarification, données
 * ------------------------------------------------------------------ */

import { useMemo, useRef, useState } from 'react'
import {
  Building2,
  Check,
  Database,
  Download,
  Info,
  MapPin,
  RotateCcw,
  Save,
  Settings as SettingsIcon,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Field,
  InfoNote,
  Input,
  SegmentedControl,
  Switch,
  Table,
  Tabs,
  Td,
  Th,
  Tr,
  Textarea,
} from '../components/ui.jsx'
import { useApp } from '../store/AppStore.jsx'
import { OPTIONS } from '../lib/domain.js'
import { downloadFile, eur, nf, todayISO } from '../lib/utils.js'

export default function Settings() {
  const { data, actions, toast } = useApp()
  const [tab, setTab] = useState('agence')

  return (
    <div className="space-y-4 max-w-[1100px]">
      <Card padded={false}>
        <div className="px-4 pt-1">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'agence', label: 'Agence', icon: Building2 },
              { value: 'tarifs', label: 'Tarification & règles', icon: SettingsIcon },
              { value: 'options', label: 'Catalogue options', icon: Sparkles },
              { value: 'donnees', label: 'Données', icon: Database },
            ]}
          />
        </div>
      </Card>

      {tab === 'agence' && <AgencyTab />}
      {tab === 'tarifs' && <PricingTab />}
      {tab === 'options' && <OptionsTab />}
      {tab === 'donnees' && <DataTab toast={toast} />}
    </div>
  )
}

/* ============================== Agence ============================== */

function AgencyTab() {
  const { data, actions } = useApp()
  const [form, setForm] = useState(data.agency)
  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(data.agency), [form, data.agency])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          icon={Building2}
          title="Identité de l'agence"
          subtitle="Ces informations apparaissent en en-tête des contrats et des factures"
          action={
            <Button
              variant={dirty ? 'accent' : 'outline'}
              icon={Save}
              disabled={!dirty}
              onClick={() => actions.updateAgency(form)}
            >
              {dirty ? 'Enregistrer' : 'À jour'}
            </Button>
          }
        />

        <div className="grid sm:grid-cols-2 gap-3 mt-5">
          <Field label="Nom commercial">
            <Input value={form.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Raison sociale">
            <Input value={form.legalName} onChange={(e) => set({ legalName: e.target.value })} />
          </Field>
          <Field label="Accroche" className="sm:col-span-2">
            <Input value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} />
          </Field>
          <Field label="Adresse" className="sm:col-span-2">
            <Input value={form.address} onChange={(e) => set({ address: e.target.value })} />
          </Field>
          <Field label="Code postal">
            <Input value={form.zip} onChange={(e) => set({ zip: e.target.value })} />
          </Field>
          <Field label="Ville">
            <Input value={form.city} onChange={(e) => set({ city: e.target.value })} />
          </Field>
          <Field label="Téléphone">
            <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} />
          </Field>
          <Field label="SIRET">
            <Input value={form.siret} onChange={(e) => set({ siret: e.target.value })} className="font-mono" />
          </Field>
          <Field label="N° TVA intracommunautaire">
            <Input value={form.tvaNumber} onChange={(e) => set({ tvaNumber: e.target.value })} className="font-mono" />
          </Field>
          <Field label="IBAN">
            <Input value={form.iban} onChange={(e) => set({ iban: e.target.value })} className="font-mono" />
          </Field>
          <Field label="BIC">
            <Input value={form.bic} onChange={(e) => set({ bic: e.target.value })} className="font-mono" />
          </Field>
          <Field label="Capital social">
            <Input value={form.capital} onChange={(e) => set({ capital: e.target.value })} />
          </Field>
          <Field label="RCS / greffe">
            <Input value={form.rcs} onChange={(e) => set({ rcs: e.target.value })} />
          </Field>
          <Field label="Horaires d'ouverture" className="sm:col-span-2">
            <Input value={form.openingHours} onChange={(e) => set({ openingHours: e.target.value })} />
          </Field>
        </div>
      </Card>

      <Card padded={false}>
        <div className="px-5 pt-5">
          <CardHeader icon={MapPin} title="Agences et points de retrait" subtitle="Utilisés pour les départs et restitutions" />
        </div>
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <Th>Agence</Th>
                <Th>Adresse</Th>
                <Th>Téléphone</Th>
                <Th align="right">Véhicules</Th>
              </tr>
            </thead>
            <tbody>
              {data.branches.map((b) => (
                <Tr key={b.id}>
                  <Td className="font-medium text-ink-800">{b.name}</Td>
                  <Td className="text-[12.5px] text-ink-500">{b.address}</Td>
                  <Td className="text-[12.5px] text-ink-500 tnum">{b.phone}</Td>
                  <Td align="right" className="tnum text-ink-700">
                    {data.vehicles.filter((v) => v.branchId === b.id).length}
                  </Td>
                </Tr>
              ))}
              <Tr>
                <Td className="font-medium text-ink-800">Livraison domicile</Td>
                <Td className="text-[12.5px] text-ink-500">Sur rendez-vous, zone de 40 km</Td>
                <Td className="text-[12.5px] text-ink-500 tnum">{data.agency.phone}</Td>
                <Td align="right" className="text-ink-300">—</Td>
              </Tr>
            </tbody>
          </Table>
        </div>
      </Card>
    </div>
  )
}

/* ============================ Tarification ============================ */

function PricingTab() {
  const { data, actions } = useApp()
  const s = data.settings

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader icon={SettingsIcon} title="Règles de tarification" subtitle="Valeurs par défaut appliquées aux nouveaux véhicules et contrats" />
        <div className="grid sm:grid-cols-3 gap-3 mt-5">
          <Field label="Taux de TVA" hint="Appliqué sur les nouvelles lignes">
            <SegmentedControl
              value={String(s.vatRate)}
              onChange={(v) => actions.updateSettings({ vatRate: Number(v) })}
              options={[
                { value: '0.2', label: '20 %' },
                { value: '0.1', label: '10 %' },
                { value: '0', label: 'Exonéré' },
              ]}
              className="w-full"
            />
          </Field>
          <Field label="Km inclus / jour" hint="Forfait kilométrique standard">
            <Input
              type="number"
              value={s.defaultKmPerDay}
              onChange={(e) => actions.updateSettings({ defaultKmPerDay: Number(e.target.value) })}
            />
          </Field>
          <Field label="Km supplémentaire (€)" hint="Au-delà du forfait">
            <Input
              type="number"
              step="0.01"
              value={s.defaultExtraKmRate}
              onChange={(e) => actions.updateSettings({ defaultExtraKmRate: Number(e.target.value) })}
            />
          </Field>
        </div>

        <InfoNote tone="ink" icon={Info} className="mt-4">
          Les remises longue durée sont appliquées automatiquement : <strong>−5 %</strong> à partir de 7 jours,{' '}
          <strong>−10 %</strong> à partir de 14 jours et <strong>−18 %</strong> à partir de 30 jours. La caution est de
          800 € et passe à 1 500 € pour les véhicules dont le tarif journalier dépasse 100 €.
        </InfoNote>
      </Card>

      <Card>
        <CardHeader icon={Check} title="Automatisations" subtitle="Comportements du CRM lors des mouvements de flotte" />
        <div className="mt-5 space-y-4 divide-y divide-line">
          <div className="pb-4">
            <Switch
              checked={s.autoInvoiceOnReturn}
              onChange={(v) => actions.updateSettings({ autoInvoiceOnReturn: v })}
              label="Proposer la facture à la clôture d'une location"
              hint="Une fois l'état des lieux de retour enregistré, le CRM propose de générer la facture."
            />
          </div>
          <div className="pb-4">
            <Switch
              checked={s.requireDeposit}
              onChange={(v) => actions.updateSettings({ requireDeposit: v })}
              label="Exiger une empreinte de caution avant le départ"
              hint="Affiche un rappel sur la fiche contrat tant que la caution n'est pas confirmée."
            />
          </div>
          <div>
            <Field label="Rappel de relance facture (jours avant échéance)" className="max-w-sm">
              <Input
                type="number"
                value={s.reminderDays}
                onChange={(e) => actions.updateSettings({ reminderDays: Number(e.target.value) })}
              />
            </Field>
          </div>
        </div>
      </Card>
    </div>
  )
}

/* ============================== Options ============================== */

function OptionsTab() {
  return (
    <Card padded={false}>
      <div className="px-5 pt-5">
        <CardHeader
          icon={Sparkles}
          title="Catalogue des options"
          subtitle="Prestations additionnelles proposées lors de la création d'un contrat"
        />
      </div>
      <div className="mt-4">
        <Table>
          <thead>
            <tr>
              <Th>Option</Th>
              <Th align="center">Identifiant</Th>
              <Th align="center">Mode de facturation</Th>
              <Th align="right">Tarif</Th>
              <Th align="right">Exemple 7 jours</Th>
            </tr>
          </thead>
          <tbody>
            {OPTIONS.map((o) => (
              <Tr key={o.id}>
                <Td className="font-medium text-ink-800">{o.label}</Td>
                <Td align="center">
                  <span className="font-mono text-[11.5px] text-ink-500">{o.id}</span>
                </Td>
                <Td align="center">
                  <Badge tone={o.once ? 'violet' : 'ink'} size="sm">
                    {o.once ? 'Forfait unique' : 'Par jour'}
                  </Badge>
                </Td>
                <Td align="right" className="tnum text-ink-800">{eur(o.price)}</Td>
                <Td align="right" className="tnum text-ink-600">{eur(o.once ? o.price : o.price * 7)}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </div>
      <div className="px-5 py-4">
        <InfoNote tone="ink" icon={Info}>
          Le catalogue est fixe dans cette version. Les tarifs d'options s'ajoutent au prix de base et sont soumis à la
          TVA au même titre que la location.
        </InfoNote>
      </div>
    </Card>
  )
}

/* ============================== Données ============================== */

function DataTab({ toast }) {
  const { data, actions } = useApp()
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const fileRef = useRef(null)

  const summary = useMemo(
    () => [
      { label: 'Véhicules', value: data.vehicles.length },
      { label: 'Clients', value: data.clients.length },
      { label: 'Réservations', value: data.reservations.length },
      { label: 'Interventions', value: data.maintenance.length },
      { label: 'Factures', value: data.invoices.length },
    ],
    [data],
  )

  const exportJSON = () => {
    downloadFile(`autoloc-sauvegarde-${todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json')
    toast('Sauvegarde JSON téléchargée')
  }

  const importJSON = (file) => {
    const reader = new FileReader()
    reader.onload = () => actions.importData(String(reader.result))
    reader.readAsText(file)
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader icon={Database} title="Volume de données" subtitle="Tout est stocké dans le stockage local du navigateur" />
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mt-5">
          {summary.map((s) => (
            <div key={s.label} className="rounded-xl border border-line px-3.5 py-3">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-400">{s.label}</div>
              <div className="font-display text-xl font-bold text-ink-900 tnum mt-0.5">{nf(s.value)}</div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader icon={Save} title="Sauvegarde et restauration" subtitle="Exportez vos données ou rechargez une sauvegarde" />
        <div className="flex flex-wrap gap-2 mt-5">
          <Button variant="primary" icon={Download} onClick={exportJSON}>
            Exporter la sauvegarde (JSON)
          </Button>
          <Button variant="outline" icon={Upload} onClick={() => fileRef.current?.click()}>
            Importer une sauvegarde
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) importJSON(f)
              e.target.value = ''
            }}
          />
        </div>
        <InfoNote tone="amber" icon={Info} className="mt-4">
          L'import remplace l'intégralité des données actuelles. Exportez d'abord une sauvegarde si vous souhaitez
          pouvoir revenir en arrière.
        </InfoNote>
      </Card>

      <Card>
        <CardHeader icon={RotateCcw} title="Réinitialisation" subtitle="Repartir d'un état propre" />
        <div className="flex flex-wrap gap-2 mt-5">
          <Button variant="outline" icon={RotateCcw} onClick={() => setConfirmReset(true)}>
            Recharger le jeu de démonstration
          </Button>
          <Button variant="danger" icon={Trash2} onClick={() => setConfirmClear(true)}>
            Effacer toutes les données
          </Button>
        </div>
        <InfoNote tone="rose" icon={Trash2} className="mt-4">
          <strong>Effacer toutes les données</strong> vide le parc, les clients, les contrats, l'entretien et la
          facturation. Les paramètres de l'agence sont conservés.
        </InfoNote>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={actions.resetDemoData}
        title="Recharger le jeu de démonstration"
        message="Toutes les données actuelles seront remplacées par un jeu de démonstration généré aléatoirement. Cette action est irréversible."
        confirmLabel="Recharger"
        tone="primary"
      />

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={actions.clearAll}
        title="Effacer toutes les données"
        message="Le parc, les clients, les contrats, l'entretien et la facturation seront définitivement supprimés de ce navigateur."
        confirmLabel="Tout effacer"
      />
    </div>
  )
}
