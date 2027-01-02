# nhl-betclic-quant-pipeline

Pipeline **local, reproductible et versionné** de modélisation sportive quantitative :

1. **Priorité #1 — NHL (pointeurs)** : buts, passes, points, tirs, temps de glace (TOI), PP, via l'API officielle NHL.
2. **Priorité #2 — Football** : 1X2, Double Chance, Over/Under, BTTS, stats joueurs si disponibles.
3. **Couverture #3 — Tous les marchés publics Betclic** : extraction/normalisation sous schéma commun + appariement conservateur.

> **Disclaimer** : ce projet est un outil de recherche statistique. **Aucune garantie de profit.** Les paris sportifs comportent un risque de perte et sont soumis à la législation locale et aux CGU des opérateurs. Ne misez jamais sur la base de ce seul outil. Respecter les conditions d'utilisation de Betclic : uniquement des données publiques, avec rate-limiting, cache et fallback manuel CSV/JSON en cas de blocage.

## Garde-fous non négociables

- **Aucune fuite temporelle** : toutes les features sont strictement antérieures au match (`shift(1)`, fenêtres 3/5/10/20), validation par blocs temporels (expanding walk-forward, purge + embargo).
- **Évaluation complète** : EV, Brier, log-loss, ECE (calibration), drawdown max, ROI hors-échantillon, bankroll virtuelle.
- **Règle d'or anti-biais** : toute cote Betclic non appariée avec certitude est marquée `UNMATCHED` et **exclue** du calcul de mise.
- **Local-first** : cache JSON/Parquet sur disque, pas de dépendance à un quota cloud, secrets dans `.env` (ignoré par Git).

## Arborescence

```text
config/settings.yaml          Priorités sports, seuils EV, Kelly, chemins cache
src/ingestion/nhl_api.py      API NHL + cache JSON/Parquet + fixture --dry-run
src/ingestion/football_data.py Ingestion résultats/stats + cache
src/ingestion/betclic_scraper.py Extraction marchés publics + normalisation + matching + fallback CSV/JSON
src/features/nhl_skaters.py   Rolling features strictement pré-match
src/features/football_features.py Forme rolling, repos, confrontations, xG si dispo
src/models/train_ensemble.py  XGBoost / LightGBM / CatBoost + calibration Isotonic/Platt
src/models/predict_value.py   Probabilités calibrées, overround, EV, Kelly fractionné, exports
src/backtest/walk_forward.py  Validation temporelle, métriques, equity & drawdown
src/cli.py                    ingest | features | train | predict | backtest | run-daily
tests/                        Tests unitaires (anti-fuite, EV, schémas)
reports/                      Rapports Markdown/CSV générés localement
install_and_diagnose.py       Installation .venv + diagnostic environnement/réseau
```

## Setup (Python 3.11+)

### Windows (PowerShell) — cas de ta capture d'écran

Sur Windows, `python3` et `.venv/bin/python` **n'existent pas** : c'est `py` et `.venv\Scripts\python`.
PowerShell 5.1 ne supporte pas non plus `&&` : lance les commandes **une par une**.

```powershell
# 0) Prérequis (une seule fois) : Python 3.11+ depuis python.org ("Add python.exe to PATH")
py --version          # doit afficher 3.11 ou plus ; sinon utiliser : python --version
git --version         # si absent : https://git-scm.com/download/win

# 1) Récupérer le projet (tu étais dans C:\Users\hugom, pas dans le repo !)
cd $HOME\Documents
git clone https://github.com/hm3282039-art/jeux-coriger.git
cd jeux-coriger
# (alternative sans Git : bouton vert "Code" -> "Download ZIP" -> extraire -> cd dedans)

# 2) Installation complète : crée .venv, installe tout, puis diagnostique
py install_and_diagnose.py --install

# 3) Toutes les commandes passent par le Python du venv (chemin Windows) :
.\.venv\Scripts\python install_and_diagnose.py     # diagnostic seul
.\.venv\Scripts\python -m pytest -q                # 78 tests attendus
.\.venv\Scripts\python -m src.cli ingest --dry-run # fixtures offline
.\.venv\Scripts\python -m src.cli run-daily --dry-run
Copy-Item .env.example .env                        # facultatif (clés API)
# Scraper HTML dynamique (optionnel) :
.\.venv\Scripts\python -m playwright install chromium
```

### Linux / macOS

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env
```

Ou en une commande (installation + diagnostic) :

```bash
python3 install_and_diagnose.py --install
```

Diagnostic seul :

```bash
python3 install_and_diagnose.py
```

`playwright install chromium` n'est nécessaire **que** pour le scraping HTML dynamique (mode live), pas pour `--dry-run`, ni pour l'import manuel JSON/CSV.

## Commandes

```bash
# 1) Tests unitaires (78 tests : anti-fuite temporelle, EV/Kelly, schémas, matching, ensemble, parsers live)
# Windows : remplacer ".venv/bin/python" par ".\.venv\Scripts\python"
.venv/bin/python -m pytest -q

# 2) Qualité code
.venv/bin/python -m ruff check src tests install_and_diagnose.py

# 3) Ingestion hors-ligne (fixtures reproductibles, aucun réseau requis)
.venv/bin/python -m src.cli ingest --dry-run

# 4) Ingestion réelle (selon les accès réseau de votre machine)
.venv/bin/python -m src.cli ingest --sport nhl
.venv/bin/python -m src.cli ingest --sport football
.venv/bin/python -m src.cli ingest --sport betclic --manual-file data/manual_betclic/export.json

# 5) Features sans fuite (rolling prior shift(1) + fenêtres 3/5/10/20)
.venv/bin/python -m src.cli features --dry-run          # fixtures
.venv/bin/python -m src.cli features --sport nhl        # depuis le cache local

# 6) Entraînement ensemble calibré (XGBoost + LightGBM + CatBoost, Isotonic/Platt)
.venv/bin/python -m src.cli train --dry-run             # ~20 s sur les fixtures
.venv/bin/python -m src.cli train                       # données du cache live
# -> models/*.joblib + models/train_summary.json (LogLoss/Brier/ECE hors-échantillon)

# 7) Backtest walk-forward (purge + embargo, EV/ROI simulés hors-échantillon)
.venv/bin/python -m src.cli backtest --dry-run
# -> reports/backtest_summary.md

# 8) Prédictions du jour (probabilités calibrées -> EV -> Kelly -> CSV)
.venv/bin/python -m src.cli predict --dry-run           # slate = dernière date des fixtures
.venv/bin/python -m src.cli predict --date 2027-01-02   # depuis les marchés Betclic en cache
# -> reports/predictions_YYYY-MM-DD.csv (MATCHED / UNMATCHED / VALUE_BET / NO_VALUE)

# 9) Pipeline complet du jour (ingest -> features -> predict [+ backtest])
.venv/bin/python -m src.cli run-daily --dry-run --with-backtest
```

Chaque commande accepte `--config config/settings.yaml` et `--log-level DEBUG|INFO|WARNING`.

## Chaîne de traitement (protocole en 7 étapes)

1. **Audit + installation** : `install_and_diagnose.py` (Python, RAM/CPU/disque, libs, accès NHL/Betclic).
2. **Git** : tout le code est versionné, caches et secrets exclus (`.gitignore`).
3. **Ingestion + cache** : `ingest` (NHL API officielle, football, Betclic) avec `--dry-run` offline.
4. **Features + anti-fuite** : `features` ; garde-fou `check_features_are_prior_only` qui recalcule
   chaque feature depuis les lignes strictement antérieures et lève une erreur au moindre écart
   (testé dans `tests/test_features_no_leakage.py`).
5. **Entraînement + calibration** : `train` ; moyenne pondérée XGBoost/LightGBM/CatBoost puis
   calibration Isotonic ou Platt sur un bloc chronologique dédié (jamais le bloc de test) ;
   métriques hors-échantillon poolées : LogLoss, Brier, ECE.
6. **Backtest** : `backtest` ; walk-forward expanding avec purge (1 match) + embargo (1 jour),
   décision EV/Kelly sur cotes (réelles appariées en live ; prior public bruité + marge en
   dry-run), rapport `reports/backtest_summary.md` (ROI simulé, drawdown max).
7. **Prédictions** : `predict` ; export `reports/predictions_YYYY-MM-DD.csv` avec le schéma commun
   Betclic + `match_status` (MATCHED/UNMATCHED), `p_calibrated`, `ev`, `stake` et `recommendation`
   (`VALUE_BET` / `NO_VALUE` / `UNMATCHED`). Les `UNMATCHED` ne sont jamais misés.

## Sorties types (dry-run vérifiées)

```text
[features] nhl      : rows=5760  model_ready=5472 features=80
[features] football : rows=320   model_ready=306  features=58
[train] nhl/points_1plus    : log_loss=0.6407 brier=0.2248 ece=0.0497
[backtest] rapport : ./reports/backtest_summary.md
[predict] 151 lignes | matched=149 unmatched=2 value_bets=72 stake<=2% bankroll -> reports/predictions_2025-01-28.csv
```

## Limites connues

- **Ingestion NHL live** : le calendrier api-web renvoie la semaine entière par date → les matchs sont dédupliqués par `game_id`. Les lignes joueurs sont extraites de `playerByGameStats.{homeTeam,awayTeam}.{forwards,defense}` (schéma 2023+, TOI `MM:SS`) ; si l'api-web ne fournit pas de joueurs, bascule automatique sur **statsapi.web.nhl.com** (TOI, PP TOI, mises au jeu) avec disjoncteur après 3 échecs. Le résultat d'`ingest` affiche `games_with_skaters` et `parse_sources` pour vérifier que l'extraction n'est pas vide.
- **Betclic** : le site charge ses cotes en JavaScript et utilise des balises personnalisées (`a.cardEvent[data-qa=event-card]` portant `data-match-id`, cotes dans `div.market_odds > bc-button-wrapper`, libellé collé à la valeur : `Arsenal 1,14`). Le parser **bottom-up** part des cotes et remonte vers leurs métadonnées ; la date manquante est tolérée (NaT, jamais inventée — predict borné à l'heure de scrape). Si le DOM change : `.\.venv\Scripts\python tools\dump_betclic_html.py` sauvegarde le HTML + le JSON embarqué et liste les sélecteurs réels. Alternative immédiate : copier `data/manual_betclic/template.csv` vers `export.csv`, y coller de **vraies** cotes (les lignes d'exemple sont à remplacer), puis `ingest --sport betclic --manual-file data/manual_betclic/export.csv`.
- En dry-run, le bookmaker est simulé (prior public bruité + marge de 6 %) : le ROI simulé mesure la cohérence de la chaîne complète, pas une performance réelle attendue.
- En mode live, les marchés football ne sont prédits que si l'événement peut être relié sans ambiguïté à un match de la base ; sinon ils restent `UNMATCHED` (règle d'or).
- Les modèles ne constituent pas un conseil en investissement ni une prédiction garantie.
