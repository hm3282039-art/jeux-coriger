"""Moteur de décision : cote implicite, suppression d'overround, EV, Kelly fractionné.

Formules :
- p_imp = 1 / odds_decimal
- overround = sum(p_imp) - 1
- EV = p_cal * odds_decimal - 1
- Kelly fractionné = fraction * (p*o - 1) / (o - 1), plafonné à max_fraction de bankroll

Aucune garantie de profit : ces valeurs sont des estimations hors-échantillon.
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd


def implied_probability(odds_decimal: float | np.ndarray) -> float | np.ndarray:
    """Cote implicite brute 1 / odds_decimal."""
    odds = np.asarray(odds_decimal, dtype=float)
    if np.any(~np.isfinite(odds)) or np.any(odds <= 1.0):
        raise ValueError("Les cotes décimales doivent être finies et > 1")
    res = 1.0 / odds
    return float(res) if res.ndim == 0 else res


def _proportional(q: np.ndarray) -> np.ndarray:
    return q / q.sum()


def _shin(q: np.ndarray) -> np.ndarray:
    """Suppression d'overround selon Shin (1993).

    Résout par dichotomie le paramètre z in [0, 1) tel que :
        sum_i (sqrt(z^2 + 4(1-z) * q_i^2 / sum(q)) - z) / (2(1-z)) = 1
    avec la limite z -> 1 : q_i^2 / sum(q).
    """
    total = q.sum()
    a = (q**2) / total

    def shin_probs(z: float) -> np.ndarray:
        if z >= 1.0 - 1e-10:
            return a
        return (np.sqrt(z**2 + 4.0 * (1.0 - z) * a) - z) / (2.0 * (1.0 - z))

    f0 = float(shin_probs(0.0).sum() - 1.0)
    if f0 <= 0:
        return _proportional(q)
    lo, hi = 0.0, 1.0 - 1e-10
    for _ in range(100):
        mid = (lo + hi) / 2.0
        if float(shin_probs(mid).sum() - 1.0) > 0:
            lo = mid
        else:
            hi = mid
    p = shin_probs((lo + hi) / 2.0)
    return p / p.sum()


def remove_overround(
    odds_by_selection: dict[str, float] | list[float],
    method: str = "shin",
) -> dict[str, float] | list[float]:
    """Retire l'overround d'un marché complet (toutes les issues présentes).

    method : 'raw' (aucune correction), 'proportional', 'shin'.
    """
    if isinstance(odds_by_selection, dict):
        keys = list(odds_by_selection.keys())
        odds = np.array([odds_by_selection[k] for k in keys], dtype=float)
    else:
        keys = None
        odds = np.asarray(odds_by_selection, dtype=float)
    if odds.ndim != 1 or len(odds) == 0:
        raise ValueError("Marché vide ou invalide")
    q = implied_probability(odds)
    if method == "raw":
        p = q
    elif method == "proportional":
        p = _proportional(q)
    elif method == "shin":
        p = _shin(q)
    else:
        raise ValueError(f"Méthode d'overround inconnue : {method}")
    return dict(zip(keys, map(float, p))) if keys is not None else p.tolist()


def expected_value(p_calibrated: float, odds_decimal: float) -> float:
    """EV = p_cal * odds_decimal - 1."""
    if not 0.0 <= p_calibrated <= 1.0:
        raise ValueError("p_calibrated doit être dans [0, 1]")
    if odds_decimal <= 1.0:
        raise ValueError("odds_decimal doit être > 1")
    return p_calibrated * odds_decimal - 1.0


def kelly_stake_fraction(
    p_calibrated: float,
    odds_decimal: float,
    kelly_fraction: float = 0.10,
    max_fraction_of_bankroll: float = 0.02,
) -> float:
    """Kelly fractionné, borné à [0, max_fraction_of_bankroll]."""
    if not 0.0 < kelly_fraction <= 1.0:
        raise ValueError("kelly_fraction doit être dans (0, 1]")
    if max_fraction_of_bankroll <= 0:
        raise ValueError("max_fraction_of_bankroll doit être > 0")
    ev = expected_value(p_calibrated, odds_decimal)
    if ev <= 0:
        return 0.0
    full_kelly = ev / (odds_decimal - 1.0)
    return float(min(max(0.0, kelly_fraction * full_kelly), max_fraction_of_bankroll))


def select_value_bets(
    df: pd.DataFrame,
    p_col: str = "p_calibrated",
    odds_col: str = "odds_decimal",
    status_col: str = "match_status",
    min_ev: float = 0.03,
    min_probability: float = 0.10,
    min_odds: float = 1.20,
    max_odds: float = 15.0,
    kelly_fraction: float = 0.10,
    max_fraction_of_bankroll: float = 0.02,
    bankroll: float = 1000.0,
) -> pd.DataFrame:
    """Filtre les paris à valeur positive et calcule EV + mise Kelly fractionnée.

    Règle d'or : toute ligne dont ``match_status != 'MATCHED'`` est exclue.
    """
    required = {p_col, odds_col, status_col}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Colonnes manquantes : {sorted(missing)}")
    out = df.copy()
    out["ev"] = np.where(
        out[p_col].notna() & out[odds_col].notna(),
        out[p_col].astype(float) * out[odds_col].astype(float) - 1.0,
        np.nan,
    )

    def _safe_kelly(p: Any, o: Any) -> float:
        try:
            pf = float(p)
            of = float(o)
        except (TypeError, ValueError):
            return 0.0
        if not math.isfinite(pf) or not 0.0 <= pf <= 1.0 or not math.isfinite(of) or of <= 1.0:
            return 0.0
        return kelly_stake_fraction(pf, of, kelly_fraction, max_fraction_of_bankroll)

    out["kelly_fraction"] = [_safe_kelly(p, o) for p, o in zip(out[p_col], out[odds_col])]
    out["stake"] = out["kelly_fraction"] * bankroll
    mask = (
        (out[status_col] == "MATCHED")
        & (out["ev"] > min_ev)
        & (out[p_col] >= min_probability)
        & (out[odds_col] >= min_odds)
        & (out[odds_col] <= max_odds)
        & (out["stake"] > 0)
    )
    return out.loc[mask].copy()


def export_predictions(df: pd.DataFrame, path: str | Path, fmt: str = "csv") -> Path:
    """Exporte un DataFrame de prédictions en CSV ou JSON local."""
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    if fmt == "csv":
        df.to_csv(p, index=False)
    elif fmt == "json":
        df.to_json(p, orient="records", indent=2, date_format="iso")
    else:
        raise ValueError(f"Format non supporté : {fmt}")
    return p


def simulate_pnl(
    bets: pd.DataFrame,
    outcome_col: str = "won",
    stake_col: str = "stake",
    odds_col: str = "odds_decimal",
) -> np.ndarray:
    """Rendement net par mise (pour backtest / equity curve)."""
    if bets.empty:
        return np.array([], dtype=float)
    stake = bets[stake_col].astype(float).to_numpy()
    won = bets[outcome_col].astype(bool).to_numpy()
    odds = bets[odds_col].astype(float).to_numpy()
    return np.where(won, stake * (odds - 1.0), -stake)


def safe_ev(p_cal: float, odds: float) -> float:
    """Alias tolérant aux bornes pour affichage (ne lève pas sur p hors bornes)."""
    if not math.isfinite(p_cal) or not math.isfinite(odds) or odds <= 1.0:
        return float("nan")
    return p_cal * odds - 1.0


PREDICTION_EXTRA_COLUMNS = [
    "match_status", "matched_name", "match_confidence", "p_raw",
    "p_calibrated", "fair_prob", "ev", "kelly_fraction", "stake", "recommendation",
]


def _market_type_for_target(target: str) -> str:
    return {
        "points_1plus": "player_points",
        "goals_1plus": "player_goals",
        "assists_1plus": "player_assists",
        "shots_1plus": "player_shots",
    }.get(target, target)


def _fit_prior_models(
    ready: pd.DataFrame,
    feature_cols: list[str],
    targets: list[str],
    cfg: dict,
    n_estimators: int = 200,
) -> tuple[dict[str, Any], pd.Timestamp, pd.DataFrame]:
    """Entraîne un modèle calibré par cible sur les lignes antérieures au slate.

    Anti-fuite : aucune ligne du slate (date à prédire) n'entre dans le train.
    Retourne ``(models, slate_date, d_sorted)``.
    """
    from src.models.train_ensemble import _final_model

    d = ready.copy()
    d["game_date_utc"] = pd.to_datetime(d["game_date_utc"], utc=True, errors="coerce")
    d = d.sort_values("game_date_utc", kind="mergesort").reset_index(drop=True)
    slate_date = d["game_date_utc"].max()
    train = d[d["game_date_utc"] < slate_date].reset_index(drop=True)
    models: dict[str, Any] = {}
    for t in targets:
        col = f"target_{t}"
        if col in train.columns and train[col].nunique() > 1:
            models[t] = _final_model(train, feature_cols, col, cfg, n_estimators=n_estimators)[0]
    return models, slate_date, d


def _expanding_prior(d: pd.DataFrame, target_col: str) -> np.ndarray:
    """Prior public antérieur (shift 1) aligné sur ``d`` trié chronologiquement."""
    s = d[target_col].astype(float)
    prior = s.shift(1).expanding(min_periods=50).mean().fillna(s.mean()).clip(0.05, 0.95)
    return prior.to_numpy(dtype=float)


def _empty_prediction_row() -> dict[str, Any]:
    return {
        "match_status": "UNMATCHED", "matched_name": "", "match_confidence": 0.0,
        "p_raw": np.nan, "p_calibrated": np.nan, "fair_prob": np.nan,
        "ev": np.nan, "kelly_fraction": 0.0, "stake": 0.0, "recommendation": "UNMATCHED",
    }


def run_predict(cfg: dict, date: str | None = None, dry_run: bool = False, n_estimators: int = 200) -> dict:
    """Étape 7 : probabilités calibrées -> EV -> Kelly -> ``predictions_{date}.csv``.

    Règle d'or : les marchés ``UNMATCHED`` restent dans l'export avec
    ``recommendation = UNMATCHED`` et une mise nulle — jamais devinés.
    """
    # Imports paresseux (évite les imports lourds pour les tests de décision).
    from pathlib import Path as _Path

    import pandas as pd

    from src.backtest.walk_forward import simulate_book_odds
    from src.models.train_ensemble import load_feature_tables, load_model

    dec = cfg.get("decision", {})
    models_dir = _Path(cfg["paths"].get("models_dir", "./models"))
    reports_dir = _Path(cfg["paths"].get("reports_dir", "./reports"))
    reports_dir.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(int(cfg.get("models", {}).get("random_state", 42)))
    nhl_targets = list(cfg.get("models", {}).get(
        "nhl_targets", ["points_1plus", "goals_1plus", "assists_1plus"]
    ))
    fb_targets = list(cfg.get("models", {}).get(
        "football_targets", ["home_win", "draw", "away_win", "btts_yes", "over_2_5"]
    ))
    min_conf = float(cfg.get("betclic", {}).get("matching", {}).get("min_confidence", 0.90))

    rows: list[dict[str, Any]] = []
    slate_date = pd.Timestamp.utcnow()

    if dry_run:
        # -------- NHL : slate = dernière date du dataset dry-run --------
        tables = load_feature_tables("nhl", cfg, dry_run=True)
        ready = tables["ready"]
        cols = tables["feature_cols"]
        models, slate_date, d_sorted = _fit_prior_models(ready, cols, nhl_targets, cfg, n_estimators)
        slate_pos = d_sorted.index[d_sorted["game_date_utc"] == slate_date].to_numpy()
        slate = d_sorted.loc[slate_pos]
        for t in nhl_targets:
            if t not in models:
                continue
            model = models[t]
            p_raw = model.base.predict_proba(slate[cols])
            p_cal = model.predict_proba(slate[cols])
            prior = _expanding_prior(d_sorted, f"target_{t}")
            odds = simulate_book_odds(prior[slate_pos], rng)
            for i, (_, r) in enumerate(slate.iterrows()):
                rows.append(
                    {
                        "event_id": f"NHL-{int(r['game_id'])}", "sport": "nhl", "league": "NHL",
                        "start_time_utc": r["game_date_utc"], "market_type": _market_type_for_target(t),
                        "selection": "Over 0.5", "player_name": r["player_name"], "line": "0.5",
                        "odds_decimal": float(odds[i]), "scraped_at_utc": pd.Timestamp.utcnow().isoformat(),
                        "match_status": "MATCHED", "matched_name": r["player_name"],
                        "match_confidence": 1.0, "p_raw": float(p_raw[i]), "p_calibrated": float(p_cal[i]),
                        "fair_prob": np.nan, "ev": float(p_cal[i]) * float(odds[i]) - 1.0,
                        "kelly_fraction": 0.0, "stake": 0.0, "recommendation": "NO_VALUE",
                    }
                )
        # -------- Football : 1X2 (marché complet) + OU + BTTS --------
        fb = load_feature_tables("football", cfg, dry_run=True)
        fb_ready = fb["ready"]
        fb_cols = fb["feature_cols"]
        fb_models, fb_slate_date, fb_sorted = _fit_prior_models(fb_ready, fb_cols, fb_targets, cfg, n_estimators)
        fb_pos = fb_sorted.index[fb_sorted["game_date_utc"] == fb_slate_date].to_numpy()
        fb_slate = fb_sorted.loc[fb_pos]
        three = [t for t in ("home_win", "draw", "away_win") if t in fb_models]
        if three and len(fb_slate):
            pcals = {t: fb_models[t].predict_proba(fb_slate[fb_cols]) for t in three}
            praws = {t: fb_models[t].base.predict_proba(fb_slate[fb_cols]) for t in three}
            for i, (_, r) in enumerate(fb_slate.iterrows()):
                cal_vec = np.array([pcals[t][i] for t in three], dtype=float)
                raw_vec = np.array([praws[t][i] for t in three], dtype=float)
                if cal_vec.sum() <= 0:
                    continue
                cal_vec = cal_vec / cal_vec.sum()
                raw_vec = raw_vec / raw_vec.sum()
                odds_vec = []
                for t in three:
                    prior = _expanding_prior(fb_sorted, f"target_{t}")
                    odds_vec.append(float(simulate_book_odds(np.array([prior[fb_pos[i]]]), rng)[0]))
                fair = remove_overround(odds_vec, method=str(dec.get("overround_removal", "shin")))
                sel_map = {"home_win": "Home", "draw": "Draw", "away_win": "Away"}
                for k, t in enumerate(three):
                    rows.append(
                        {
                            "event_id": f"FB-{int(r['game_id'])}", "sport": "football",
                            "league": str(r.get("league", "")),
                            "start_time_utc": r["game_date_utc"], "market_type": "1x2",
                            "selection": sel_map[t], "player_name": "", "line": "",
                            "odds_decimal": odds_vec[k], "scraped_at_utc": pd.Timestamp.utcnow().isoformat(),
                            "match_status": "MATCHED", "matched_name": "",
                            "match_confidence": 1.0, "p_raw": float(raw_vec[k]),
                            "p_calibrated": float(cal_vec[k]), "fair_prob": float(fair[k]),
                            "ev": float(cal_vec[k]) * odds_vec[k] - 1.0,
                            "kelly_fraction": 0.0, "stake": 0.0, "recommendation": "NO_VALUE",
                        }
                    )
        for t in ("btts_yes", "over_2_5"):
            if t not in fb_models or not len(fb_slate):
                continue
            model = fb_models[t]
            p_raw = model.base.predict_proba(fb_slate[fb_cols])
            p_cal = model.predict_proba(fb_slate[fb_cols])
            prior = _expanding_prior(fb_sorted, f"target_{t}")
            odds = simulate_book_odds(prior[fb_pos], rng)
            sel = "Yes" if t == "btts_yes" else "Over 2.5"
            mt = "btts" if t == "btts_yes" else "over_under"
            for i, (_, r) in enumerate(fb_slate.iterrows()):
                rows.append(
                    {
                        "event_id": f"FB-{int(r['game_id'])}", "sport": "football",
                        "league": str(r.get("league", "")),
                        "start_time_utc": r["game_date_utc"], "market_type": mt,
                        "selection": sel, "player_name": "", "line": "2.5" if t == "over_2_5" else "",
                        "odds_decimal": float(odds[i]), "scraped_at_utc": pd.Timestamp.utcnow().isoformat(),
                        "match_status": "MATCHED", "matched_name": "",
                        "match_confidence": 1.0, "p_raw": float(p_raw[i]),
                        "p_calibrated": float(p_cal[i]), "fair_prob": np.nan,
                        "ev": float(p_cal[i]) * float(odds[i]) - 1.0,
                        "kelly_fraction": 0.0, "stake": 0.0, "recommendation": "NO_VALUE",
                    }
                )
        # Cas UNMATCHED volontaires (nom inconnu + sport sans modèle) : exclusion.
        rows.append(
            {
                "event_id": "E3", "sport": "nhl", "league": "NHL",
                "start_time_utc": slate_date, "market_type": "player_points",
                "selection": "Over 0.5", "player_name": "ZZZ Unknown Player", "line": "0.5",
                "odds_decimal": 1.90, "scraped_at_utc": pd.Timestamp.utcnow().isoformat(),
                **_empty_prediction_row(),
            }
        )
        rows.append(
            {
                "event_id": "O1", "sport": "basket", "league": "NBA",
                "start_time_utc": slate_date, "market_type": "1x2",
                "selection": "Home", "player_name": "", "line": "",
                "odds_decimal": 1.55, "scraped_at_utc": pd.Timestamp.utcnow().isoformat(),
                **_empty_prediction_row(),
            }
        )
    else:
        # -------- Mode live : marchés Betclic en cache + modèles entraînés --------
        cache_dir = _Path(cfg["paths"].get("raw_betclic_dir", "./cache/betclic"))
        candidates = sorted(cache_dir.glob("betclic_markets_*.csv"))
        if not candidates:
            raise FileNotFoundError(
                "Aucun marché Betclic en cache : lancer `ingest --sport betclic` (ou --manual-file) d'abord."
            )
        markets = pd.read_csv(candidates[-1])
        try:
            tables = load_feature_tables("nhl", cfg, dry_run=False)
        except FileNotFoundError as exc:
            raise FileNotFoundError(
                "Cache NHL absent : lancer `ingest --sport nhl` d'abord "
                "(les marchés joueurs Betclic ont besoin de l'historique des joueurs)."
            ) from exc
        ready = tables["ready"]
        from src.ingestion.betclic_scraper import apply_matching

        references = {"nhl": sorted(ready["player_name"].dropna().astype(str).unique().tolist())}
        matched = apply_matching(markets, reference_names=references, min_confidence=min_conf)
        for r in matched.itertuples(index=False):
            row = {
                "event_id": r.event_id, "sport": r.sport, "league": r.league,
                "start_time_utc": r.start_time_utc, "market_type": r.market_type,
                "selection": r.selection, "player_name": r.player_name, "line": r.line,
                "odds_decimal": float(r.odds_decimal), "scraped_at_utc": r.scraped_at_utc,
                "match_status": r.match_status,
                "matched_name": str(getattr(r, "matched_name", "") or ""),
                "match_confidence": float(getattr(r, "match_confidence", 0.0) or 0.0),
                "p_raw": np.nan, "p_calibrated": np.nan, "fair_prob": np.nan,
                "ev": np.nan, "kelly_fraction": 0.0, "stake": 0.0, "recommendation": "NO_VALUE",
            }
            target_from_market = {
                "player_points": "points_1plus", "player_goals": "goals_1plus",
                "player_assists": "assists_1plus", "player_shots": "shots_1plus",
            }.get(str(r.market_type))
            if r.match_status == "MATCHED" and target_from_market and str(r.sport) == "nhl":
                model_file = models_dir / f"nhl_{target_from_market}.joblib"
                if model_file.exists():
                    bundle = load_model(model_file)
                    model = bundle["model"]
                    # Borne anti-fuite : heure du match si connue, sinon heure de
                    # scrape (le scrape précède le match) — jamais le futur.
                    ref_time = pd.to_datetime(r.start_time_utc, utc=True, errors="coerce")
                    if pd.isna(ref_time):
                        ref_time = pd.to_datetime(getattr(r, "scraped_at_utc", None), utc=True, errors="coerce")
                    if pd.isna(ref_time):
                        ref_time = pd.Timestamp.utcnow().tz_convert("UTC")
                    hist = ready[
                        (ready["player_name"].astype(str) == str(r.matched_name))
                        & (pd.to_datetime(ready["game_date_utc"], utc=True) < ref_time)
                    ]
                    if not hist.empty:
                        latest = hist.sort_values("game_date_utc", kind="mergesort").iloc[[-1]]
                        row["p_calibrated"] = float(model.predict_proba(latest)[0])
                        row["p_raw"] = float(model.base.predict_proba(latest)[0])
                        row["ev"] = row["p_calibrated"] * row["odds_decimal"] - 1.0
                    else:
                        # Joueur inconnu de notre base : on exclut (règle d'or).
                        row["match_status"] = "UNMATCHED"
                        row["recommendation"] = "UNMATCHED"
                else:
                    row["match_status"] = "UNMATCHED"
                    row["recommendation"] = "UNMATCHED"
            elif r.match_status != "MATCHED":
                row["recommendation"] = "UNMATCHED"
            rows.append(row)

    preds = pd.DataFrame(rows)
    if preds.empty:
        raise ValueError("run_predict : aucune ligne de prédiction produite")
    # Décision : EV + Kelly fractionné + filtres ; les UNMATCHED sont exclus
    # automatiquement par select_value_bets (match_status != 'MATCHED').
    value = select_value_bets(
        preds,
        min_ev=float(dec.get("min_ev", 0.03)),
        min_probability=float(dec.get("min_probability", 0.10)),
        min_odds=float(dec.get("min_odds", 1.20)),
        max_odds=float(dec.get("max_odds", 15.0)),
        kelly_fraction=float(dec.get("kelly_fraction", 0.10)),
        max_fraction_of_bankroll=float(dec.get("kelly_max_fraction_of_bankroll", 0.02)),
        bankroll=float(dec.get("bankroll", 1000.0)),
    )
    preds["kelly_fraction"] = 0.0
    preds["stake"] = 0.0
    if len(value):
        preds.loc[value.index, "kelly_fraction"] = value["kelly_fraction"].to_numpy()
        preds.loc[value.index, "stake"] = value["stake"].to_numpy()
        preds.loc[value.index, "recommendation"] = "VALUE_BET"
    preds.loc[preds["match_status"] != "MATCHED", "recommendation"] = "UNMATCHED"

    if dry_run:
        out_date = date or pd.Timestamp(slate_date).strftime("%Y-%m-%d")
    else:
        out_date = date or pd.Timestamp.utcnow().strftime("%Y-%m-%d")
    out_path = reports_dir / f"predictions_{out_date}.csv"
    export_predictions(preds, out_path)
    return {
        "file": str(out_path),
        "rows": int(len(preds)),
        "matched": int((preds["match_status"] == "MATCHED").sum()),
        "unmatched": int((preds["recommendation"] == "UNMATCHED").sum()),
        "value_bets": int((preds["recommendation"] == "VALUE_BET").sum()),
        "total_stake": float(preds["stake"].sum()),
        "disclaimer": (
            "Aucune garantie de profit : EV/Kelly indicatifs, probabilités calibrées hors-échantillon."
        ),
    }
