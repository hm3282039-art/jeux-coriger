# Lucky Mirage

**Un casino 100 % fictif.** Machine à sous et blackjack, en jetons verts qui ne s'achètent pas, ne se
vendent pas et ne se transfèrent pas. Aucun serveur, aucun compte, aucune donnée envoyée : la partie
vit dans le `localStorage` de ton navigateur.

Le but du projet est double — faire un jeu agréable à jouer, et montrer comment on code des règles de
jeu **vérifiables** : chaque table affiche un retour au joueur (RTP) calculé, jamais affirmé.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:5173 — aperçu chaud
npm run check      # format + lint + types + tests
npm run build      # bundle statique dans dist/
```

Node 22 est requis (`crypto.getRandomValues` global).

## Les deux tables

| Table                             | Ce qu'elle est                                                           | RTP                                                                          |
| --------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| **Mirage Reels** (machine à sous) | 3 rouleaux pondérés, 6 symboles, ligne unique lue de gauche à droite     | **95,87 %** — dénombré sur les 216 combinaisons                              |
| **Table Noire** (blackjack)       | 6 jeux, croupier planté sur 17 soft, blackjack 3:2, double et séparation | dépend du joueur — **98,72 % mesurés** sur 60 000 tours en stratégie de base |

La table de gains, les poids des rouleaux, les limites de mise et les règles du sabot sont des
**données**, dans `src/games/*/config.ts`. Les modifier casse un test si le jeu sort de sa bande de
conception : c'est voulu.

## Comment est organisé le code

```
src/
├── config.ts            identité, économie, progression : les chiffres sont tous ici
├── core/                ce qui n'est pas un jeu
│   ├── bank/            cagnotte + journal des transactions
│   ├── events/          bus d'événements typé
│   ├── money/           type `Chips` (entier nominatif) + formatage
│   ├── progress/        niveau et titre, cosmétiques
│   ├── rng/             sources aléatoires injectables (seed + crypto)
│   ├── session/         orchestrateur : argent + stats + sauvegarde
│   ├── stats/           compteurs de tour
│   ├── storage/         schéma versionné, migrations, lecture défensive
│   └── utils/           gardes et erreurs
├── games/
│   ├── game-contract.ts vocabulary commun à une table
│   ├── catalog.ts       inscription des tables
│   ├── slots/           config · odds · engine · controller
│   └── blackjack/       config · deck · hand · engine · strategy · simulate · controller
└── ui/
    ├── app.ts           coquille, navigation, réglages
    ├── router.ts        routage par hash
    ├── dom.ts           aides DOM (pas de framework, jamais d'innerHTML)
    ├── audio/           sons synthétisés en WebAudio (zéro fichier)
    ├── components/      HUD, rack, cartes, rouleaux, modale, toasts
    ├── views/           hall, machine, table
    └── styles/          tokens · base · shell · slots · blackjack
```

Le détail des couches et des invariants est dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), la
partie règles et économie dans [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).

## Les quatre règles qu'on ne casse pas

1. **Un moteur de jeu ne touche jamais l'argent ni le DOM.** Il reçoit un état, il en renvoie un
   autre. Les jetons bougent uniquement dans `CasinoSession`.
2. **Une source d'aléatoire s'injecte.** Aucun `Math.random()` dans les règles : avec la même graine,
   une donne se rejoue à l'identique, en test comme dans la console.
3. **Le solde se recalcule depuis le journal.** On n'écrase pas un chiffre, on append une écriture.
   Une sauvegarde truquée est réparée ou jetée, jamais cruée.
4. **Les chiffres affichés sont calculés.** `computeOdds()` pour la machine, `simulate()` pour le
   blackjack. Si un nombre ne peut pas être calculé, on affiche une note — pas un faux pourcentage.

## Ajouter une table

1. Créer `src/games/<jeu>/` avec `config.ts` (données), `engine.ts` (fonctions pures), un
   `*-controller.ts` (le seul qui parle à la session).
2. Décrire la table via `GameDescriptor` (`src/games/game-contract.ts`).
3. L'inscrire dans `src/games/catalog.ts`.
4. Créer la vue dans `src/ui/views/` et ajouter le `case` dans `src/ui/app.ts` — le compilateur
   signale l'aiguillage manquant s'il est oublié.
5. Écrire les tests de règles **avant** de polir l'affichage.

## Debug dans la console

```js
LuckyMirage.session.balance; // cagnotte courante
LuckyMirage.session.statistics; // tours, RTP observé, plus gros gain
LuckyMirage.catalog.find('slots'); // contrôleur + descriptif de la machine
LuckyMirage.app.devtools.session.level; // niveau et titre
```

## Et éthiquement

Le projet n'a aucun mécanisme de paiement, aucune progression qui force à rejouer, aucune roulette
de récompense cachée. Les compteurs de perte et de session restent visibles, le renflouage est
gratuit et illimité, et un bandeau le dit en pied de page. Si jouer cesse d'être un jeu :
**Joueurs Info Service, 09 74 75 13 13** (appel non surtaxé, France).
