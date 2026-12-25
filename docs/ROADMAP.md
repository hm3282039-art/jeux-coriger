# Roadmap

Ce qui est fait, ce qui reste, dans l'ordre où ça a du sens.

## Fait (v0.2)

- [x] Socle sans framework : Vite + TypeScript strict, ESLint type-aware, Prettier, Vitest.
- [x] `core` complet : cagnotte à journal, RNG injectable, bus typé, sauvegarde versionnée et
      lecture défensive, progression, statistiques, cartes partagées.
- [x] Mirage Reels : moteur pur, chances dénombrées, RTP verrouillé par test.
- [x] Table Noire : machine à états, stratégie de base, simulation d'RTP, compte Hi-Lo.
- [x] La Roue Mirage : roulette européenne, neuf familles de paris, RTP exact dénombré.
- [x] Le Comptoir Poker : Jacks or Better 9/6, distribution dénombrée, coach mesuré.
- [x] Champ de Mines et L'Aviateur : mini-jeux à loi publique, RTP construit à 99 %.
- [x] Le Mur des Paris : épreuves et cotes entièrement fictives, marge explicite.
- [x] Interface : hall en trois familles, sept tables, HUD, rack de jetons, modales,
      notifications, sons synthétisés, badges RTP avec note de méthode.
- [x] Dette du journal résolue : l'ancrage de troncature reste exact après des centaines de
      mouvements, y compris avec des renflouages entre les reports.
- [x] 250 tests, dont les tests DOM des sept tables (montage, routage, clics, settlement en
      quittant une table).
- [x] Documentation (README, architecture, design de jeu) alignée sur les sept tables.

## Court terme — la partie qui manque encore

- [ ] **Rejouabilité affichée.** Un historique des 20 derniers tours avec leurs graines, cliquable
      pour rejouer la donne dans une table en mode lecture seule.
- [ ] **Sauvegarde exportable.** Télécharger / recharger le point de partie en JSON (l'infrastructure
      de schéma la permet déjà, il manque l'UI).
- [ ] **Tests visuels.** Playwright sur trois largeurs, plus une capture par écran. Les tests DOM
      actuels prouvent que ça monte, pas que c'est beau.
- [ ] **Enveloppe des règles injectables.** `playDealer` accepte déjà `{ dealerStandsOnSoft17 }` ;
      pousser la logique jusqu'à `BlackjackRules` passé partout, pour tester H17, DAS off, etc.

## Moyen terme — consolider avant d'étendre

1. **Tests visuels.** Playwright sur trois largeurs, plus une capture par écran. Les tests DOM
   actuels prouvent que les sept tables montent et se jouent, pas que chaque pixel est beau.
2. **Rejouabilité affichée.** Un historique des derniers tours avec leurs graines, cliquable pour
   rejouer la donne en lecture seule.
3. **Sauvegarde exportable.** Télécharger / recharger le point de partie en JSON (l'infrastructure
   de schéma la permet déjà, il manque l'UI).
4. **Réglages de blackjack injectables.** `playDealer` accepte déjà `{ dealerStandsOnSoft17 }` ;
   pousser la logique jusqu'à `BlackjackRules` passé partout, pour tester H17, DAS off, etc.

Toute nouvelle table devra suivre le même contrat : moteur pur testé avant la vue, chances
calculées et affichées avec leur méthode, aucun chiffre décoratif.

## Long terme — ce qu'on ne fera que sur demande explicite

- [ ] Backend (compte, classements) : à traiter comme un **autre** projet, avec ses propres questions
      de modération, de conformité et de sécurité. Le `KeyValueStore` de `core/storage` est déjà une
      interface : le remplacer par un client HTTP ne touche aucun moteur de jeu.
- [ ] Internationalisation. Le français est aujourd'hui dans les vues ; une abstraction `t()` viendra
      au premier locuteur qui n'en parle pas.
- [ ] Manette / accessibilité avancée : navigation au focus déjà correcte, mais les tableaux de
      paiement gagneraient un mode lecteur d'écran dédié.

## Dette connue, assumée

- `readAt` centralise une assertion de tableau : nécessaire avec `noUncheckedIndexedAccess`, mais il
  existe une fois par module d'utilitaires, pas vingt fois dans le code de jeu.
- Les paliers de mise sont figés dans la config ; un `BetLimits` dynamique (selon la table, la
  réputation du joueur) demande une refactorisation du rack.
- Le `Ledger` compresse son historique au-delà de 250 écritures : les stats de long terme vivent dans
  `PlayerStats`, pas dans le journal. C'est cohérent, mais ça veut dire que le journal n'est pas
  archivable tel quel. L'ancrage lui-même est aujourd'hui testé au-delà de plusieurs troncatures.
