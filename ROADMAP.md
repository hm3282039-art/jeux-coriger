# ROADMAP — Améliorations du prototype quant NHL / Betclic

> État au 2027-01-02 : pipeline complet fonctionnel (7 étapes), 78 tests verts,
> ingestion NHL live validée (23 256 lignes joueurs réelles), calibration ECE 1-2 %,
> backtest walk-forward opérationnel. Betclic = parser adapté au DOM réel + fallback
> manuel. Ce document liste **tout ce qui peut booster le prototype**, priorisé.

Légende : ⭐⭐⭐ = impact majeur · Effort : XS (<1h) / S (1-3h) / M (3-8h) / L (1-2 j)

---

## 1. DONNÉES & INGESTION

| # | Amélioration | Pourquoi | Comment | Impact | Effort |
|---|---|---|---|---|---|
| 1.1 | **Extracteur JSON embarqué Betclic** | Le HTML contient `"odds":` ×197 dans un script JSON — plus stable que le CSS (survit aux renommages de classes) | Le dump sauvegarde déjà `reports/betclic_state_*.json` ; écrire `extract_state_markets()` : parcourir l'arbre JSON, trouver les dicts avec `odds` + `matchId`, mapper vers le schéma commun | ⭐⭐⭐ | S |
| 1.2 | **Historiser les cotes** (open → close) | Le mouvement de ligne est une **feature prédictive** ET permet de calculer la CLV (#4.3) | À chaque `ingest betclic` : append dans `cache/betclic/odds_history.parquet` (event_id, market, odds, scraped_at) au lieu d'écraser | ⭐⭐⭐ | XS |
| 1.3 | **Plus d'historique NHL** (3-5 saisons) | Le modèle actuel apprend sur ~700 matchs ; 3 saisons ≈ 3700 matchs → ECE et LogLoss meilleurs, surtout sur les marchés rares | `ingest --sport nhl --start-date 2023-10-01 --end-date 2025-06-30` (2 exécutions, cache) | ⭐⭐⭐ | XS |
| 1.4 | **Gardien partant adverse confirmé** | Le SV% du gardien est le 1er levier du marché goals ; actuellement on prend le 1er gardien listé (souvent le starter, mais pas garanti) | Endpoint statsapi `probable_starters` ou `gamecenter/boxscore` champ `starter` (bool sur goalies) ; feature `f_opp_goalie_is_starter`, SV% rolling du gardien **partant** sur 5 matchs | ⭐⭐⭐ | S |
| 1.5 | **Lignes réelles (L1/L2/PP1)** via play-by-play | Les `line_mate_ids` sont vides en live ; le play-by-play (pairings on-ice) permet les vrais coéquipiers → `f_line_mates_points` devient puissant | Endpoint `gamecenter/{id}/play-by-play` : shifts + `situationCode` → coéquipiers 5v5 / PP ; stocker player_id pairs | ⭐⭐ | M |
| 1.6 | **Résultats NHL auto + PnL réel** | Vérifier les prédictions contre les vrais résultats (validation continue, pas de saisie manuelle) | Endpoint `/v1/score/{date}` ; job `settle` : marquer won/lost les paris du CSV, recalculer bankroll réelle | ⭐⭐⭐ | S |
| 1.7 | **Cotes d'autres books** (The Odds API, gratuit 500 req/mois) | Comparer Betclic vs marché moyen : une cote > moyenne + modèle > marché = signal fort ; clé API dans `.env` | `src/ingestion/odds_api.py` (même schéma commun) ; feature `f_odds_rank_betclic` | ⭐⭐ | S |
| 1.8 | **Football : compo & blessures** | Les absences clés bougent les probas 1X2/BTTS | football-data.org (déjà branché) : endpoint `match` → lineups si dispo ; feature binaire absence titulaire | ⭐ | S |

## 2. FEATURES & MODÈLES

| # | Amélioration | Pourquoi | Comment | Impact | Effort |
|---|---|---|---|---|---|
| 2.1 | **Régularisation par optuna** | Hyper-paramètres actuels choisis à la main (depth 4, lr 0.05) ; un tuning par cible gagne typiquement 2-5 % de LogLoss | `pip install optuna` ; `walk_forward_eval` comme fonction objectif (LogLoss moyen) ; 30-50 essais par cible | ⭐⭐ | S |
| 2.2 | **Stacking au lieu de moyenne fixe** | XGB/LGBM/CatBoost ont des forces différentes par cible ; une régression logistique sur leurs 3 probas apprend les poids | Bloque calibration : features = [p_xgb, p_lgb, p_cat] → LogisticRegression (Platt multi) ; fallback moyenne si <300 échantillons | ⭐⭐ | S |
| 2.3 | **Calibration par segment** | Un isotonic global est imparfait dans les extrêmes (cotes > 4) ; calibrer par tranche de `p_raw` améliore l'ECE où ça compte (les value bets) | `CalibratedEnsemble` : dict de calibrateurs par bin [0-.2-.4-.6-.8-1] ; #échantillons min 100/bin sinon global | ⭐⭐ | S |
| 2.4 | **Baseline Dixon-Coles (football)** | Modèle statistique Poisson bivarié avec correction faible-score : référence métier du 1X2, et excellent si peu de données | `src/models/dixon_coles.py` : att/def par équipe + rho, fit MLE sur windows passées ; comparer LogLoss ML vs DC dans le rapport | ⭐⭐ | M |
| 2.5 | **Position joueur (F/D) + âge + numéro de ligne** | Les défenseurs ont des profils points très différents ; le « rank » dans l'équipe (TOI moyen prior) prédit le PP TOI | Endpoint `/v1/roster/{team}/{season}` → position, âge ; features catégorielles (one-hot F/D) | ⭐⭐ | S |
| 2.6 | **SHAP pour l'interprétation** | Savoir POURQUOI le modèle aime un pari (garde-fou anti-modèle boîte noire, détection de features qui trichent) | `pip install shap` ; script `tools/explain.py` : top 10 features par value bet du jour | ⭐ | S |
| 2.7 | **Drift detection (PSI)** | Si les données live divergent du train (règles NHL, style de jeu), la calibration se dégrade silencieusement | PSI par feature (train vs 200 dernières lignes live) dans `run_train` ; alerte si PSI > 0.2 | ⭐ | XS |
| 2.8 | **Features de marché** (si cotes historisées 1.2) | `f_odds_delta_24h`, `f_line_moved_down` (argent entrant sur le joueur) : très prédictif quand dispo | Jointure odds_history → features ; nécessite 1.2 | ⭐⭐ | S |

## 3. DÉCISION & BANKROLL

| # | Amélioration | Pourquoi | Comment | Impact | Effort |
|---|---|---|---|---|---|
| 3.1 | **Anti-double-exposition** | Parier goals ET points du même joueur (même match) = corrélés ; Kelly naif double le risque | Dans `select_value_bets` : clé (event_id, player_name) → garder le meilleur EV seulement, ou Kelly réduit 50 % | ⭐⭐⭐ | XS |
| 3.2 | **CLV tracking** | LA métrique des parieurs pro : si ta cote prise < cote fermeture, tu bats le marché même avant le match | Nécessite 1.2 + un scrape la veille ; rapport mensuel CLV moyen par marché | ⭐⭐⭐ | S |
| 3.3 | **Bankroll dynamique** | Kelly sur bankroll courante (croissance composée) + stop-loss (−10 % = pause 48 h) | État bankroll dans `cache/bankroll.json` ; `predict` lit/maj ; règle stop-loss dans `select_value_bets` | ⭐⭐ | S |
| 3.4 | **Règles no-bet** | Les marges Betclic sur les petits marchés peuvent dépasser l'edge du modèle | Filtre : overround marché > 8 % → skip ; p_cal < 0.15 sur cotes > 6 → skip (variance) | ⭐⭐ | XS |
| 3.5 | **Alertes Discord/Telegram** | Voir les value bets sans ouvrir le CSV | `tools/notify.py` : webhook Discord, message formaté du top 5 EV du jour ; appelé par `run-daily` | ⭐ | XS |

## 4. BACKTEST & VALIDATION

| # | Amélioration | Pourquoi | Comment | Impact | Effort |
|---|---|---|---|---|---|
| 4.1 | **Backtest sur cotes réelles** | Le bookmaker simulé (prior+6 %) ne mesure pas l'edge réel ; avec cotes historiques Betclic/odds-api, le ROI simulé devient crédible | Nécessite 1.2 (historisation) sur 4-6 semaines avant de ré-architecturer `run_backtest` (cotes jointes par event_id+market) | ⭐⭐⭐ | M |
| 4.2 | **Split par saison** | Complète le walk-forward : train 2023-24 + 2024-25 → test 2025-26 = test sur un bloc entièrement inconnu | Option `--holdout-season` dans `train` ; rapport séparé | ⭐⭐ | XS |
| 4.3 | **Intervalle de confiance du ROI** | ROI +43 % sur 2100 paris ≈ ±8 % ; afficher l'IC 95 % évite de croire à un edge fantôme | Bootstrap 1000 tirages des paris (fonction `roi_confidence_interval`) dans le rapport MD | ⭐⭐ | XS |
| 4.4 | **Matrice de sensibilité** | Tester min_ev 0.02/0.03/0.05 × kelly 0.1/0.2 : montrer que l'edge survit aux paramètres (robustesse) | Boucle sur `run_backtest` avec configs variantes ; heatmap MD | ⭐ | S |

## 5. AUTOMATISATION & UX

| # | Amélioration | Pourquoi | Comment | Impact | Effort |
|---|---|---|---|---|---|
| 5.1 | **Planificateur Windows** | Le pipeline doit tourner SEUL chaque matin | `schtasks /create /tn "QuantDaily" /tr "C:\...\run_daily.bat" /sc daily /st 09:00` ; `.bat` fourni dans `scripts/` | ⭐⭐⭐ | XS |
| 5.2 | **Dashboard local Streamlit** | Visualiser equity, calibration, value bets sans lire les CSV | `pip install streamlit` ; `tools/dashboard.py` (courbe bankroll, plot calibration, table du jour) ; `streamlit run` | ⭐⭐ | M |
| 5.3 | **CI GitHub Actions** | Les tests tournent à chaque push — plus jamais de ZIP cassé (leçon src/models) | `.github/workflows/ci.yml` : `pip install -r requirements.txt && pytest -q && ruff check` | ⭐⭐⭐ | XS |
| 5.4 | **Logs rotatifs + résumé d'erreurs** | Diagnostiquer un échec nocturne sans console ouverte | `logging.handlers.RotatingFileHandler` dans cli ; fin de `run-daily` : compte des erreurs dans le résumé | ⭐ | XS |
| 5.5 | **Makefile / justfile** | Une commande lisible au lieu de 6 | `make daily` = ingest + features + predict ; cible `verify` = pytest + ruff | ⭐ | XS |
| 5.6 | **Versionnage du modèle** (hash des données) | Savoir quel dataset a produit quel joblib | `meta["data_hash"]` = hash des parquets au moment du train ; affiché dans predict | ⭐ | XS |

## 6. CONFORMITÉ (rappel non négociable)

- Respecter les CGU Betclic / NHL : pages publiques, rate-limit (déjà en place), **aucun contournement de protection** ; si le site change/bloque → fallback manuel ou The Odds API (1.7).
- Jouer comporte des risques : jouer uniquement de l'argent qu'on peut perdre, respecter la législation locale (18+).
- Le prototype reste un **outil de recherche** : aucune garantie de profit, ne jamais miser sur un seul modèle sans check manuel.

---

## TOP 5 — ce qui booste le plus, le plus vite

1. **5.3 CI GitHub Actions** (XS) — finit les ZIP cassés, tout est testé au push.
2. **1.3 Plus d'historique NHL** (XS) — 2 lignes de commande, +400 % de données d'entraînement.
3. **1.2 + 4.3 Historisation des cotes + IC du ROI** (S) — transforme le prototype en machine à mesurer l'edge réel (CLV).
4. **3.1 Anti-double-exposition** (XS) — corrige le plus gros biais de risque actuel du Kelly.
5. **1.4 Gardien partant confirmé** (S) — la plus grosse feature prédictive manquante du marché goals.

## Ordre recommandé (sprints)

- **Sprint 1 (1 soir)** : 5.3 CI · 1.3 historique · 3.1 anti-exposition · 5.1 planificateur
- **Sprint 2 (1 week-end)** : 1.2 historisation · 4.3 IC ROI · 1.6 résultats auto · 2.1 optuna
- **Sprint 3** : 1.4 gardien starter · 2.2 stacking · 2.3 calibration par segment · 5.2 dashboard
- **Sprint 4 (données suffisantes)** : 4.1 backtest cotes réelles · 1.5 lignes réelles · 2.4 Dixon-Coles
