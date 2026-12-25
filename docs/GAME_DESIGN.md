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

## La Roue Mirage (roulette européenne)

37 cases, un seul zéro. Neuf familles de paris : plein (35:1), chances simples (1:1), douzaines et
colonnes (2:1). Chaque famille couvre un nombre de cases qui compense exactement son paiement :
`1 × 36 = 18 × 2 = 12 × 3 = 36`, soit un retour de **36/37 = 97,30 %** pour toutes les mises.

Le zéro est la seule case qui rapporte à la maison fictive : il coûte 1/37 = 2,70 points. À titre de
comparaison affichée dans le code, une roue américaine à double zéro rendrait 94,74 % — soit 2,56
points de moins. Les tests dénombrent les 37 cases pour chaque famille de pari plutôt que simuler des
millions de tours, parce qu'un dénombrement tranche là où une simulation hésite encore.

## Le Comptoir Poker (video poker Jacks or Better 9/6)

Cinq cartes, un changement. Seule une paire de valets ou mieux paie ; une paire de dix ne rend rien.
La paytable est affichée en clair en haut de la table, lignes gagnantes comprises.

La distribution initiale est entièrement dénombrable : 2 598 960 mains de cinq cartes. Sans jamais
changer une carte, la table rend **33,60 %** (`rtpNoDraw`). Ce chiffre vient de deux chemins
indépendants et testés l'un contre l'autre : l'énumération complète des mains et des formules
fermées par catégorie (`analyticHandTable()`), qui produisent les mêmes effectifs main par main —
notamment 337 920 mains « valets ou mieux » et 624 carrés.

Le retour en jeu dépend des retenues : il n'y a donc pas de RTP unique à afficher. Le coach applique
une stratégie simplifiée et lisible ; mesuré sur 1,2 million de mains avec des graines
indépendantes, il rend environ **85,0 %**, très loin du plafond théorique d'une paytable 9/6 jouée
parfaitement (99,54 % avec le bonus de la mise maximale sur la quinte royale). À l'écran, la mesure
est recalculée sur 30 000 mains après le premier rendu, avec son erreur-type : un échantillon peut
s'écarter ponctuellement de la valeur de long terme, et c'est précisément pour cela que l'incertitude
est affichée.

## Champ de Mines

Un plateau de 5×5, de 1 à 24 bombes. Le plateau est tiré avant le premier clic et ne change pas
ensuite. À chaque case sûre, le multiplicateur est recalculé depuis la probabilité exacte de survie :

```text
P(survivre à k clics) = C(25 − bombes, k) / C(25, k)
multiplicateur        = (1 / P) × 0,99
```

Le retour est donc **99 %** quel que soit le nombre de bombes et le moment de l'encaissement. Les
tests vérifient cette loi, puis confrontent de grandes simulations à l'erreur-type calculée depuis
la loi elle-même — jamais à une bande fixe devinée.

## L'Aviateur (crash)

Le multiplicateur grimpe exponentiellement, mais le point de chute est tiré **à la mise**, jamais
pendant le vol : attendre ne change donc pas ses chances. La loi est publique et affichée :

```text
P(chute > x) = 0,99 / x        (plafond de tirage : 200×)
```

À chaque palier, le produit `x × P(atteindre x)` vaut 0,99 : retirer à 1,20×, 2× ou 10× offre la
même espérance de **99 %**, seule la variance change. Les retraits automatiques sont des raccourcis,
pas des stratégies. Les tests comparent la distribution tirée à la loi annoncée, avec erreur-type.

## Paris Ligue 1 (paris sportifs fictifs)

Neuf matchs d'une journée de Ligue 1 simulée, présentés comme un vrai site de paris : affiche
vedette (le Classique), bandeau de résultats, cotes 1-N-2, coupon fixe à droite, compétitions,
classement et « Mes paris » sur les côtés. Les clubs portent leurs vrais noms ; leurs blasons sont
**recréés en CSS** aux couleurs et initiales des clubs — les logos officiels sont protégés et ne
sont pas reproduits. Les affiches ne sont pas le calendrier réel et chaque résultat est tiré dans
les probabilités annoncées : la page le dit partout où elle affiche un club.

Chaque match déclare ses probabilités réelles (victoire domicile, nul, victoire extérieur), et la
cote est construite en appliquant une **surcote de 108 %** :

```text
cote = (1 / probabilité) / 1,08
retour d'une jambe = 1 / 1,08 = 92,59 %
```

Le combiné multiplie les cotes, donc aussi les marges : le retour tombe à environ 85,73 % à deux
jambes, 79,38 % à trois et 68,53 % à cinq. Le coupon affiche ce prix avant validation, jambe par
jambe : c'est la démonstration centrale de cette table.

## Ce qui est volontairement absent

- pas de **multi-joueur**, de classement, de notification, ni de streak qui punit l'absence ;
- pas de **son obligatoire** (coupable en un clic, et mémorisé) ;
- pas de **hasard différé** type « énergie » ou « vie » : on joue quand on veut, autant qu'on veut ;
- pas de **ludification** déguisée en apprentissage : les sept tables sont des jeux de hasard
  dont on montre les chiffres, pas une formation au pari.
