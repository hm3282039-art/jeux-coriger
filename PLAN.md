# ODDSCORE — Plan d'architecture & développement

> Plateforme de **simulation sportive fictive** et de **paris virtuels** (monnaie fictive en €).
> Aucun pari réel, aucun paiement, aucun dépôt/retrait. Tout est simulé et servi côté serveur.

---

## 0. Analyse de l'environnement

| Élément | Constat |
|---|---|
| Runtimes | Node 22, npm 10, Python 3.11 (sqlite3 intégré) |
| Base de données | Pas de PostgreSQL/Docker → **SQLite** (fichier, transactionnel, intégré Node via `better-sqlite3`) |
| Réseau sandbox | Limité à github/npm/pypi → **pas d'API sportive externe** |
| Données sportives | **Seed statique de vraies équipes/joueurs/compétitions** connues (transparence : aucune API externe prétendue connectée) |

---

## 1. Stack technique proposée

| Couche | Choix | Raison |
|---|---|---|
| Backend | **Node.js + Express + Socket.IO** | REST + temps réel, écosystème mûr, léger |
| Base de données | **SQLite** via `better-sqlite3` | Transactionnel synchrone (requis pour financier), zéro serveur |
| Auth | **JWT** (`jsonwebtoken`) + **bcrypt** (`bcryptjs`) | Mots de passe hachés, sessions côté serveur |
| Moteur sportif | Modules Node autonomes par sport | Logique isolée, testable |
| Moteur de cotes | Module Node indépendant | Probabilités → cotes décimales avec marge |
| Frontend | **React 18 + Vite + TypeScript + Tailwind** (recommandé) | UI pro, composants réutilisables, responsive, animations |
| Tests | **Vitest** (unitaires + intégration) | Couvre moteurs, paris, cashout, wallet |

Alternative frontend légère (sans build) possible si tu préfères : JS vanilla + CSS.

---

## 2. Architecture des modules (côté serveur)

```
server/
  src/
    db/            Schéma, migrations, connexion SQLite (transactions)
    auth/          Inscription, login, JWT, rôles (user/admin), permissions
    data/          Service de données : seed équipes/joueurs/compétitions + CRUD admin
    sports/        Moteurs de simulation par sport
      football.js  basketball.js  tennis.js  nhl.js
      engine-core.js  (clock 1:1, état, événements, stats, probabilités)
    odds/          Moteur de cotation (marchés, cotes dynamiques, suspension)
    betting/       Paris (simple/combiné, pré-match/live), règlement, cashout
    wallet/        Solde virtuel €, transactions atomiques
    match/         Cycle de vie (programmation, start/pause/resume), superviseur
    realtime/      Socket.IO : rooms par match, broadcast events/clock/odds
    admin/         Panneau admin + journal d'audit
    api/           Routes REST (auth, matches, markets, bets, profile, admin)
  test/            Tests Vitest
```

Principe directeur : **le serveur est seul maître de la vérité** (scores, soldes, mises, cotes, cashouts). Le navigateur n'effectue aucune validation financière (règle 3 & 13).

---

## 3. Schéma de base de données (SQLite)

- `sports`, `competitions`, `teams`, `players`, `team_roster`
- `matches` (état, période, horloge, scores, probabilités, `state_json`)
- `match_lineups`, `match_events`, `match_stats`
- `markets`, `market_selections`, `odds_history`
- `users` (hash bcrypt), `wallets`, `wallet_transactions`
- `bets` (tickets), `bet_selections`
- `audit_log` (actions admin sensibles)

Toutes les opérations financières passent par `BEGIN TRANSACTION` (débit solde + insertion ticket + journal).

---

## 4. Données sportives (transparence)

Vu le réseau sandbox, **aucune API externe n'est connectée** (règle 4 respectée). Le seed intègre de **vraies** données statiques que je connais :
- **Football** : équipes réelles (ex. Premier League, La Liga…), joueurs/positions, formats de compétition (liga, coupe, playoffs).
- **Basketball** : franchises NBA + joueurs/positions.
- **Tennis** : joueurs ATP/WTA.
- **NHL** : 32 franchises + joueurs.
- Calendriers, matchs, scores et cotes = **générés par l'app** (fictifs).

Un module `data/` est conçu pour **ingérer plus tard** une API autorisée sans refonte.

---

## 5. Moteur de simulation

- **Horloge 1:1** : tick serveur (~1 s) avance l'horloge en temps réel selon les règles du sport (45'+/45' football, 3×20' NHL, quarts basket, jeux/sets tennis).
- **Offline-pause** : le superviseur compte les clients Socket.IO connectés ; à 0 → gel de l'univers (horloge figée, état persisté). Reconnexion → reprise sans accélération.
- **Cohérence** : horloge serveur de référence, timestamps sur chaque événement. L'horloge locale du client ne sert jamais aux résultats (règle 4 hors-connexion).
- **Réalisme** : les scores dérivent de ratings joueurs, forme, compo, tactique, fatigue, blessures, remplacements, avantage domicile — avec aléa contrôlé (jamais pur hasard).

---

## 6. Moteur de cotes & marchés

- Cotes décimales dérivées de probabilités (forces d'équipe + avantage domicile + forme) avec **marge de bookmaker**.
- **Live** : recalcul à chaque événement, score, temps restant, changement de compo.
- Marchés par sport (1X2, Over/Under, BTTS, score exact ; Moneyline/Total/Handicap basket ; vainqueur set/ATP ; NHL moneyline/total/period).
- **Suspension** automatique d'un marché en cas d'erreur du moteur.
- Affichage clair : cotes virtuelles, jamais présentées comme réelles.

---

## 7. Paris, cashout & portefeuille

- Paris **simples / combinés**, **pré-match / live**, multi-marchés.
- Coupon persistant (état UI), affichant sélection, cote, mise, gain potentiel, solde.
- **Mise ≤ solde** vérifiée et débitée **atomiquement** côté serveur.
- Règlement automatique (gagnant/perdant/annulé/en attente), gains calculés.
- **Cashout manuel** : valeur dynamique = projection gagnant × cote actualisée × temps restant, calculée serveur ; clôture atomique ; anti-double-cashout (verrou d'état).

---

## 8. Temps réel

Socket.IO : room par match → diffusion horloge, score, événements, marchés/odds live. Coupon et fiches mis à jour en direct.

---

## 9. Sécurité & qualité

Validation serveur systématique, anti-double-transaction (verrous/idempotence), contrôle des permissions (rôles), gestion d'erreurs, audit log admin, **tests Vitest** (moteurs, paris, cashout, wallet), documentation.

---

## 10. Plan de développement par étapes

- **Étape 0 — Fondations** : scaffold repo, serveur Express+Socket.IO, SQLite+schéma, auth JWT/bcrypt, seed de données réelles. *(Tests de base)*
- **Étape 1 — Tranche verticale Football** : moteur football (clock 1:1, events, stats, compo, probas), cotes football, paris simple/combiné pré-match+live, wallet atomique, règlement, cashout, realtime, shell frontend + pages principales (accueil, live, à venir, fiche match, coupon, mes paris, profil, classement) + auth.
- **Étape 2 — Autres sports** : moteurs + marchés Basketball, Tennis, NHL.
- **Étape 3 — Administration** : panneau admin, audit log, crédits, suspension de marchés, contrôle des cotes, correction de simulation journalisée.
- **Étape 4 — Robustesse & finition** : offline-pause, suites de tests, gestion d'erreurs, docs, polish UI/animations.

---

## 11. Limites connues (transparence)

- Pas d'API sportive externe (réseau sandbox) → données seed statiques réelles.
- Fonctionnalités très avancées (ex. règles complètes de shootout NHL, tie-breaks tennis super-détaillés) seront implémentées progressivement et signalées comme « à affiner ».
- Chaque étape sera testée et documentée ; les parties non terminées seront clairement signalées (règle 10 & 14.10).
