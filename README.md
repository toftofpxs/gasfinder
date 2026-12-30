# Gas Finder FR

Stations-service autour de soi, prix officiels datés, itinéraire en un geste. Application statique : ni compte, ni base de données, ni serveur, ni clé d'API.

## Commandes

| Commande | Effet |
| --- | --- |
| `npm install` | Installe les dépendances |
| `npm run dev` | Serveur de développement |
| `npm run build` | Vérifie les types et génère `dist/` |
| `npm test` | Tests de la logique (dates, classements, économies, lecture du flux) |
| `npm run test:e2e` | Parcours dans Edge ou Chrome, contre les vraies API |
| `npm run brands` | Met à jour `public/enseignes.json` (une fois par mois suffit) |

## Mise en ligne

Le site est publié avec GitHub Pages : https://toftofpxs.github.io/gasfinderFR/. Après une modification, `npm run deploy` génère le site et met à jour la branche `gh-pages`.

Ailleurs : déposer `dist/` sur n'importe quel hébergeur statique (Netlify, Vercel, Cloudflare Pages…) : commande `npm run build`, dossier `dist`. **Le HTTPS est obligatoire** : sans lui, les navigateurs bloquent la géolocalisation.

## Sources de données

| Donnée | Source | Licence |
| --- | --- | --- |
| Prix, adresses, coordonnées, services, horaires | [data.economie.gouv.fr](https://data.economie.gouv.fr/explore/dataset/prix-des-carburants-en-france-flux-instantane-v2/), le flux de prix-carburants.gouv.fr | Licence Ouverte |
| Enseignes | OpenStreetMap, par identifiant officiel (`ref:FR:prix-carburants`) | ODbL |
| Recherche d'adresse | Géoplateforme IGN | Licence Ouverte |
| Recherche par code postal | geo.api.gouv.fr | Licence Ouverte |
| Fond de carte | OpenStreetMap | ODbL |

Toutes ces API acceptent les appels directs du navigateur : aucun proxy n'est nécessaire.

### À savoir

- **Fuseau horaire.** Le flux étiquette `+00:00` des heures qui sont celles de Paris. `src/lib/time.ts` en tient compte. Si le ministère corrige un jour son flux, c'est là qu'il faudra intervenir.
- **Prix anciens.** Au-delà de 30 jours (`MAX_RANKED_AGE_DAYS`), un prix reste affiché mais ne peut plus être « le moins cher ».
- **Prix aberrants.** Hors de 0,30 € à 5 €, ou sans date, un prix est traité comme indisponible.
- **Distances** à vol d'oiseau, indiquées comme telles.
- **Positions douteuses.** Une station dont les coordonnées officielles s'écartent de plus d'1 km d'OpenStreetMap est signalée.
- **Couverture** : France métropolitaine et Corse, comme le flux.
- **Cache** : 10 minutes. Si la source tombe, le dernier relevé est réaffiché avec sa date et un avertissement.
- **Fond de carte.** Les serveurs publics d'OpenStreetMap conviennent à un trafic modéré ([règles d'usage](https://operations.osmfoundation.org/policies/tiles/)). Si l'audience grandit, changer l'URL des tuiles dans `src/components/StationMap.tsx`.

## Organisation

- `src/lib` : règles métier pures, testées, sans React ni réseau.
- `src/services` : accès aux API et cache.
- `src/hooks` : géolocalisation et chargement des stations.
- `src/components` : interface.
