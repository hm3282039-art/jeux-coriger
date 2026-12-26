# BetLive · paris sportifs fictifs en direct

Simulateur de paris sportifs **fictif** : monnaie virtuelle uniquement (1 000 € fictifs au départ), aucun pari ni gain réel.
Les matchs se jouent **en temps réel** : 1 minute de match = 1 minute réelle, avec une pause de 15 minutes à la mi-temps. Les cotes bougent selon le score et le temps restant.

## Fonctionnalités

- **Matchs en direct** des 5 premières divisions : Premier League, LaLiga, Serie A, Bundesliga, Ligue 1.
- **Cotes en temps réel** : recalculées chaque minute (modèle de Poisson sur les buts restants), flèches et animations à chaque variation.
- **Marchés** : résultat final (1 / X / 2), plus ou moins 2,5 buts, les deux équipes marquent.
- **Paris simples** et **paris combinés** (2 à 8 matchs, un seul choix par match, cote multipliée).
- **Règlement automatique** en fin de match ; un combiné est perdu dès qu'une jambe perd.
- **Fil en direct** des événements (buts, cartons, mi-temps, fins de match).
- **Statistiques** : paris en cours, gagnés / perdus, taux de réussite, bénéfice net.
- **Temps réel** : les matchs continuent même si la page est fermée ; au retour, le temps écoulé est rattrapé automatiquement.
- **Sauvegarde locale** (localStorage) : le solde, les paris et les matchs sont conservés.
- **Fiche de match** : score, cotes et chronologie complète (clic sur le score ou « Fiche »).

## Lancer le jeu

- **Le plus simple** : double-cliquer sur `index.html` (fonctionne directement dans le navigateur).
- Ou avec un serveur local : `npm start`, puis http://localhost:8080

La page charge `js/bundle.js`, un fichier unique généré à partir de `js/app.js`.
Après une modification de `js/`, régénérer le bundle :

```bash
npm install     # une seule fois (installe esbuild)
npm run build   # met à jour js/bundle.js
```

## Logos (local, non versionnés)

Pour afficher de vrais écussons sur ta machine, place une image par club dans le dossier `logos/`
(créé à la racine du projet), nommée avec l'identifiant du club, en PNG transparent de préférence :

- `logos/ARS.png` (Arsenal), `logos/RMA.png` (Real Madrid), `logos/PSG.png` (PSG), etc.
- Identifiants : voir `js/data/leagues.js` (premier paramètre de chaque club).

Le dossier `logos/` est ignoré par Git : ces images ne sont jamais poussées dans le dépôt.
Si un logo manque, l'écusson généré s'affiche à la place. Après ajout, recharge la page.

## Tests

Aucune dépendance à installer (Node.js 18+ suffit) :

```bash
npm test
```

Les tests couvrent les cotes, le règlement des paris, les combinés, les refus de pari, la mi-temps et la cohérence de la simulation en temps réel.

## Structure

```
index.html            page principale
css/style.css         thème et mise en page
js/app.js             interface : rendu, ticket, onglets, boucle de jeu (source)
js/bundle.js          version compilée de app.js, utilisée par index.html (générée par npm run build)
js/data/leagues.js    clubs, couleurs, notes et joueurs (données modifiables)
js/core/engine.js     simulation en temps réel, événements, cycle des journées
js/core/markets.js    modèle de cotes, marchés et règlement des sélections
js/core/betting.js    portefeuille, validation des paris, règlement, statistiques
js/core/crest.js      écussons générés (couleurs et initiales)
js/core/store.js      sauvegarde localStorage
tests/                tests unitaires (node:test)
```

## Limites et notes

- **Données** : noms de clubs, couleurs, notes et effectifs sont approximatifs et peuvent être dépassés. Ils se mettent à jour dans `js/data/leagues.js`.
- **Logos** : les écussons sont générés (couleurs + initiales). Les logos officiels sont protégés et ne sont pas inclus.
- **Derniers résultats** (dans « Mes paris ») : ils sont simulés, ils ne reflètent pas de vrais matchs.
- Ce projet est un jeu de simulation et ne propose aucun pari réel.
