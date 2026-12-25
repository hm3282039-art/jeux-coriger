# Roadmap

Ce qui est fait, ce qui reste, dans l'ordre où ça a du sens.

## Fait (v0.1)

- [x] Socle sans framework : Vite + TypeScript strict, ESLint type-aware, Prettier, Vitest.
- [x] `core` complet : cagnotte à journal, RNG injectable, bus typé, sauvegarde versionnée et
      lecture défensive, progression, statistiques.
- [x] Mirage Reels : moteur pur, chances dénombrées, RTP verrouillé par test.
- [x] Table Noire : machine à états, stratégie de base, simulation d'RTP, compte Hi-Lo.
- [x] Interface : hall, deux tables, HUD, rack de jetons, modales, notifications, sons synthétisés.
- [x] 125 tests, dont 14 tests DOM (montage, routage, clics, persistance, renflouage).
- [x] Documentation (README, architecture, design de jeu).

## Court terme — la partie qui manque encore

- [ ] **Rejouabilité affichée.** Un historique des 20 derniers tours avec leurs graines, cliquable
      pour rejouer la donne dans une table en mode lecture seule.
- [ ] **Sauvegarde exportable.** Télécharger / recharger le point de partie en JSON (l'infrastructure
      de schéma la permet déjà, il manque l'UI).
- [ ] **Tests visuels.** Playwright sur trois largeurs, plus une capture par écran. Les tests DOM
      actuels prouvent que ça monte, pas que c'est beau.
- [ ] **Enveloppe des règles injectables.** `playDealer` accepte déjà `{ dealerStandsOnSoft17 }` ;
      pousser la logique jusqu'à `BlackjackRules` passé partout, pour tester H17, DAS off, etc.

## Moyen terme — une troisième table

Ordre de difficulté croissante, et d'intérêt :

1. **Roulette européenne.** 37 cases, gains entiers faciles à dénombrer → RTP exact calculable, comme
   la machine. Bonne première extension du catalogue.
2. **Video poker (Jacks or Better).** Écart → distribution, paytable 9/6 classique. Demande un
   `engine` à deux temps, et se prête bien aux tests.
3. **Crash.** Multiplicateur déterminé par une graine vérifiable avant la mise. À n'ouvrir qu'avec un
   affichage de probabilités, sinon on quitte le contrat de transparence du projet.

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
  archivable tel quel.
