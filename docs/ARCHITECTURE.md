# Architecture

## Vue d'ensemble

```
          ┌────────────── UI (src/ui) ──────────────┐
          │ app.ts → router → views → components    │
          └───────┬───────────────────────┬─────────┘
                  │ écoute les événements │ appelle le contrôleur
          ┌───────▼─────────┐   ┌─────────▼──────────┐
          │  EventBus       │   │  Controllers       │  (src/games/*-controller.ts)
          └───────▲─────────┘   └─────────┬──────────┘
                  │ publie                │ lit / ordonne
          ┌───────┴───────────────────────▼──────────┐
          │            CasinoSession                 │  (src/core/session)
          │  Bank · PlayerStats · Persistence · RNG  │
          └───────▲───────────────────────┬──────────┘
                  │ résultats de tour     │ tickets de caisse
          ┌───────┴───────────────────────▼──────────┐
          │        Game engines (fonctions pures)    │  (src/games/*/engine.ts)
          └──────────────────────────────────────────┘
```

Le flux ne monte jamais : une vue n'appelle pas un moteur sans passer par le contrôleur, et un
moteur n'appelle personne.

## Les couches

### 1. `core/rng` — l'aléatoire injectable

`RandomSource` est une interface (`next`, `int`, `pick`). Deux implémentations :

- `createSeededRng(seed)` : mulberry32, déterministe. Utilisé par les tests et les rejouages.
- `createCryptoRng()` : `crypto.getRandomValues`. Utilisé en partie réelle, pour qu'aucun tirage ne
  soit prévisible.

Un moteur reçoit toujours une source en paramètre. Résultat : `tests/blackjack-engine.test.ts`
impose un sabot truqué et vérifie une règle précise, sans dépendre du hasard.

### 2. `core/money` et `core/bank` — la cagnotte

`Chips` est un **entier nominatif** (`number & { [brand]: 'Chips' }`). Deux avantages :

- pas de flottants, donc pas de `0.1 + 0.2` dans une table de paiement ;
- le compilateur refuse de confondre un solde, une mise et un indice de tableau.

`Ledger` est le seul endroit qui écrit un mouvement. Le solde **se recalcule** depuis les écritures,
il n'est jamais stocké comme vérité. Quand le journal dépasse 250 lignes, il est compacté : les
écritures écartées sont remplacées par une seule écriture système d'ancrage, calculée depuis la
somme brute du journal complet moins la somme des écritures conservées. Si ce report est négatif,
l'ancre est une `bet` « Report de pertes antérieures » ; dans tous les cas, elle est marquée
`system` et exclue des totaux misé/gagné, donc le recalcul du solde reste exact sans gonfler les
statistiques. C'est un invariant testé sur des troncatures répétées entrecoupées de renflouages.

### 3. `core/session` — l'unique porte d'entrée

`CasinoSession` est le seul objet qui touche à la fois l'argent, les stats, la progression et la
sauvegarde. Son API de tour :

| Méthode                             | Effet                                                         |
| ----------------------------------- | ------------------------------------------------------------- |
| `openRound(gameId, stake, label)`   | débite la mise, retourne un `RoundTicket`                     |
| `extend(ticket, amount, label)`     | relance dans le **même** tour (double, séparation)            |
| `closeRound(ticket, payout, label)` | crédite, enregistre le tour, fait le niveau, planifie le save |
| `abandon(ticket, reason)`           | rembourse (erreur moteur)                                     |

Trois invariants tenus par des tests :

- un tour produit **une** ligne de stats, même avec des relances ;
- `closeRound` refuse un payout supérieur à 1 000 × la mise (un jackpot à ×450 passe, une table
  qui déraille non) ;
- la somme du journal est toujours égale au solde affiché.

### 4. `core/storage` — la sauvegarde qu'on ne croit pas

Le `localStorage` est une source hostile : version antérieure, écriture tronquée, objet modifié à la
main. `parseSaveFile` ne fait confiance à rien et normalise champ par champ (`asChips`, `asIsoString`,
`asTransactions`). Une donnée irrécupérable retourne `null` : la session repart d'une partie neuve et
prévient par une notification. Les migrations s'alignent dans une table `Record<version, Migration>` —
il n'y en a aucune pour l'instant, mais le chemin est écrit.

### 5. `games/*` — les tables

Sept tables partagent le même squelette, et `src/games/catalog.ts` en est le registre unique :

- `config.ts` (ou `fixtures.ts` pour les paris) : données pures (poids, paytables, règles,
  limites, cotes de base). Rien de calculé qui ne soit vérifiable à la lecture.
- `odds.ts` / `simulate.ts` : la mathématique. C'est elle qui produit le RTP affiché — dénombrement
  exact (machine, roulette), formules fermées recoupées par énumération complète (video poker),
  probabilités de survie (mines, crash), marge de bookmaker (paris).
- `engine.ts` : l'état et les actions, en fonctions pures. `GameActionError` sur un coup illégal.
- `*-controller.ts` : le seul à connaître `CasinoSession`, `EventBus` et les limites réelles.
  Il traduit aussi « règles » ∩ « solde » en boutons activables, et solde une partie en cours dans
  son `destroy()` quand on quitte la table.

Chaque table publie un `GameDescriptor` (`src/games/game-contract.ts`) : identité, limites, RTP et
sa base (`exact`, `measured`, `strategy-dependent`, `constructed`), note explicative, famille de
hall (`tables`, `mini`, `paris`) et `howToPlay`. Le hall, la navigation et les badges RTP se
construisent depuis le catalogue : ajouter une table ne demande aucune retouche générique.

Deux garde-fous structurels méritent d'être nommés :

- **Aucun calcul lourd au montage d'une vue.** Énumérer les 2 598 960 mains de video poker prend
  plusieurs secondes : la vue lit `analyticHandTable()` (des formules fermées, ~microsecondes) et
  lance la mesure du coach en différé après le premier rendu. L'énumération complète reste réservée
  aux tests, qui exigent l'accord des deux méthodes main par main.
- **Quitter une table la solde.** `App` appelle `destroy()` de la vue précédente à chaque changement
  d'écran ; chaque contrôleur règle ou rembourse son ticket ouvert. On ne peut ni s'enfuir avec une
  mise, ni la laisser en attente.

Les états portent un `phase` explicite (blackjack : `betting → player → dealer → payout` ; poker :
`betting → drawing → settled` ; crash : `idle → flying → landed`) : la vue ne devine jamais l'état
d'une table, elle le lit.

### 6. `ui` — sans framework

Des vues en classes légères (`node`, `refreshFromOutside`, `handleKey`, `destroy`). Choix assumés :

- **jamais d'`innerHTML`** : tout passe par `textContent`, donc une sauvegarde altérée ne peut pas
  injecter de balise ;
- **rendu incrémental** (`CardRow`, `Reel`) : on n'ajoute que ce qui change, sinon chaque clic
  ferait clignoter la table ;
- **le routage par hash** fonctionne derrière n'importe quel proxy, sans serveur de réécriture ;
- **l'audio est synthétisé** en WebAudio, donc zéro asset, zéro requête, et l'`AudioContext` n'est
  créé qu'au premier geste (politique autoplay).

## Deux décisions qu'on nous demandera

**Pourquoi le gain est payé avant l'animation ?** Parce qu'un jeton ne doit jamais être en suspens.
Le résultat est comptable dès le clic ; les rouleaux qui tournent sont du théâtre. Même logique au
blackjack : quitter la table en pleine main appelle `finish()` — le croupier joue, la main est
réglée. On ne peut pas s'enfuir avec une mise, ni la laisser en attente.

**Pourquoi pas de framework ?** Le projet tient en ~13 100 lignes (10 000 de TypeScript, 3 100 de CSS), sans dépendance d'exécution : ni
React, ni Canvas, aucun asset. Un composant de plus dans `package.json`, c'est une surface d'attaque
et un upgrade à faire. Si l'UI grossissait vraiment (multi-joueurs, replay, i18n), on brancherait un
framework sur les vues — les moteurs, eux, n'ont rien à gagner à une réécriture.

## Qualité

`npm run check` enchaîne : `prettier --check`, `eslint`, `tsc --noEmit`, `vitest run`.
TypeScript est réglé au maximum : `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
`noImplicitOverride`, `verbatimModuleSyntax`, `noPropertyAccessFromIndexSignature`. ESLint tourne en
`recommendedTypeChecked` + `stylisticTypeChecked`, avec `no-console`, `eqeqeq`, et l'interdiction des
assertions non nulles (`!`) — d'où l'utilitaire `readAt`, qui concentre la seule assertion du projet
dans un endroit vérifié.
