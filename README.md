# AutoLoc — CRM de Location de Véhicules (Maroc)

AutoLoc est une application de gestion de location de véhicules (CRM) conçue spécifiquement pour le marché marocain. Elle permet aux agences de location de gérer leur flotte, leurs clients, leurs réservations, leur facturation et leur maintenance, tout en proposant un portail client public pour la réservation en ligne.

## Fonctionnalités Clés
- **Localisation Maroc** : Devise en Dirhams (DH), gestion des adresses, téléphones marocains et identifiants légaux (ICE).
- **Gestion de Flotte** : Suivi des véhicules, entretien et conformité.
- **Portail Public** : Interface client séparée pour consulter le catalogue, les tarifs et réserver en ligne.
- **CRM Interne** : Gestion complète des réservations, planning, clients et factures.
- **Stockage Local** : Application 100% autonome, sans backend, utilisant `localStorage`.

## Architecture Technique
- **Stack** : React 19, Vite, Tailwind CSS v4, Lucide-react.
- **Data** : Système de données basé sur un jeu de données de démonstration (seed.js) avec PRNG déterministe pour des résultats constants.
- **Persistance** : `localStorage` avec auto-génération des données et support des images.

## Prérequis
- [Node.js](https://nodejs.org/) (version 18+ recommandée)
- [npm](https://www.npmjs.com/)

## Installation

1. **Cloner ou copier les sources** dans votre répertoire de travail.
2. **Installer les dépendances** :
   ```bash
   npm install
   ```

## Lancement

### Développement
Pour lancer l'application en mode développement avec rafraîchissement automatique :
```bash
npm run dev
```
L'application sera accessible à l'adresse : `http://localhost:5173`

### Build pour la production
Pour générer les fichiers optimisés pour une mise en ligne :
```bash
npm run build
```
Les fichiers seront générés dans le dossier `/dist`.

## Dépannage
- **Application blanche ou données incohérentes** : L'application utilise `localStorage` pour persister vos données. Si vous rencontrez des problèmes d'affichage, ouvrez la console du navigateur (F12) et tapez :
  ```javascript
  localStorage.clear();
  location.reload();
  ```
- **Images non chargées** : Les photos proviennent d'Unsplash. Si une image ne s'affiche pas, le système est configuré pour charger automatiquement une image de secours par défaut.

## Structure du Projet
- `src/store/AppStore.jsx` : Gestion centrale de l'état de l'application et persistance.
- `src/lib/seed.js` : Données de démonstration et configuration de l'agence.
- `src/pages/ClientPortal.jsx` : Vue publique pour les clients.
- `src/components/Layout.jsx` : Shell applicatif (barre latérale, navigation CRM).
- `src/lib/utils.js` : Utilitaires de formatage (DH, dates françaises).

---
🤖 Généré avec [Claude Code](https://claude.com/claude-code)
