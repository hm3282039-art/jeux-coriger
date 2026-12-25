# Design du jeu

## Le cadre : un casino sans mise

Tout est fictif, et ça se voit dans le code :

- la monnaie s'appelle **jetons** (`Chips`), elle n'a pas de conversion ;
- il n'existe **aucun** chemin de paiement, d'achat, de lot, de transfert ni de lien de parrainage ;
- le renflouage est **gratuit et illimité** (`ECONOMY.bailoutAmount`), comme le bonus quotidien ;
- la progression (niveau, titre) se gagne en **volume misé**, pas en argent dépensé : on ne récompense
  pas la perte.

Les compteurs que l'industrie rend invisibles sont ici affichés : RTP observé, position nette, nombre
de renflouages, nombre de tours. Voir un solde qui fond fait partie de l'expérience.

## Économie

Tout vit dans `src/config.ts`.

| Levier             | Valeur               | Pourquoi                                                             |
| ------------------ | -------------------- | -------------------------------------------------------------------- |
| Cagnotte de départ | 1 000                | assez pour une vingtaine de tours à la machine, ou six mains serrées |
| Mise plancher      | 10                   | un seul palier d'entrée, jamais de « misers plus pour gagner plus »  |
| Renflouage         | 500                  | on remet le joueur à niveau, on ne le laisse pas sur une faillite    |
| Bonus quotidien    | 250, fenêtre de 20 h | un retour, pas un compteur de présence anxiogène                     |
| Journal persisté   | 250 écritures        | assez pour reconstruire le solde, pas assez pour grossir sans fin    |

Les montants sont des **entiers**. Aucun arrondi bancaire, aucun `toFixed` dans la logique : le type
`Chips` est nominatif et `chips()` refuse un flottant.

## Mirage Reels (machine à sous)

**Bandes.** Trois rouleaux, chacun une liste de positions pondérées. Les bandes diffèrent
volontairement (celle du centre est plus riche en symboles moyens) : c'est ce qui donne une
fréquence de gain naturelle plutôt qu'un alignement parfait trop fréquent.

**Ligne.** Une seule, lue de gauche à droite. Trois symboles = triplé ; deux symboles **depuis le
rouleau de gauche** = paire. Une paire masquée par un triplé compte pour le triplé, jamais les deux.

**Table de gains** (`src/games/slots/config.ts`) :

| Symbole    | Paire | Triplé |
| ---------- | :---: | :----: |
| Cerise     |  ×1   |   ×3   |
| Citron     |  ×2   |  ×10   |
| Cloche     |  ×5   |  ×28   |
| Étoile     |  ×7   |  ×55   |
| Diamant    |  ×12  |  ×140  |
| Sept sacré |  ×20  |  ×450  |

**Chiffres, dénombrés** (`odds.ts` boucle sur les 6×6×6 combinaisons de symboles) :

- RTP **95,87 %** — la maison fictive garde 4,13 jetons par 100 misés ;
- fréquence de gain **27,61 %** — environ un tour sur quatre ;
- triplé toutes catégories confondues : **1 sur 10** ;
- sept sacré : **1 sur 50 653**.

`tests/slots-odds.test.ts` verrouille la bande 93–97 % et une fréquence de gain entre 20 et 45 %.
Changer un poids ou un multiplicateur sans repasser la bande casse la build. Un cinquième test joue
500 000 tours avec une graine fixe et vérifie que l'observé converge vers l'annoncé.

**Pourquoi ça marche, psychologiquement.** La paie basse mais fréquente de la paire garde le joueur
en jeu ; le triplé rare à ×450 donne une histoire à raconter. Les deux sont calculés, pas ressentis.

## Table Noire (blackjack)

**Règles appliquées** (et affichées telles quelles sur la table) :

- 6 jeux, réassort sous 25 % de cartes restantes ;
- croupier planté sur 17, **y compris 17 soft** (règle S17, la plus favorable des deux) ;
- blackjack naturel payé **3:2**, un 21 après séparation payé 1:1 ;
- double sur deux cartes, et après séparation ; un as séparé ne reçoit qu'une carte ;
- séparation limitée à deux mains ;
- pas d'assurance, pas d'abandon.

**Pourquoi pas de RTP « exact ».** Au blackjack, l'avantage de la maison dépend de ce que fait le
joueur : entre la stratégie de base et le jeu au feeling, on trouve ~99,5 % et ~96 %. Afficher un
seul chiffre serait un mensonge. La table affiche donc `theoreticalRtp: null` + une note, et le
chiffre vient d'une mesure :

```ts
simulate(60_000); // src/games/blackjack/simulate.ts
// → RTP 98,72 % · blackjack naturels 4,56 % des mains · 9 581 sauts
```

La simulation applique `strategy.ts` (la stratégie de base S17/DAS) tour après tour, graine fixe. Le
test `blackjack-sim.test.ts` vérifie la fourchette, le taux de blackjack naturel attendu (~1/21) et
la reproductibilité.

**Le coach.** `strategy.ts` est une implémentation lisible des trois tables classiques (paires,
souples, dures), avec repli propre quand le double ou la séparation est impossible. Il ne parle que
pendant la phase `player`, et un bouton le fait taire.

**Le comptage Hi-Lo.** Affiché dans le panneau Sabot, sans triche : comme la composition complète
d'un sabot a un compte Hi-Lo nul, le compte des cartes sorties est exactement l'opposé de celui des
cartes restantes. Le module `deck.ts` l'explique et s'en sert.

## Ce qui est volontairement absent

- pas de **multi-joueur**, de classement, de notification, ni de streak qui punit l'absence ;
- pas de **son obligatoire** (coupable en un clic, et mémorisé) ;
- pas de **hasard différé** type « énergie » ou « vie » : on joue quand on veut, autant qu'on veut ;
- pas de **ludification** déguisée en apprentissage : les deux tables sont des jeux de hasard
  dont on montre les chiffres, pas une formation au pari.
