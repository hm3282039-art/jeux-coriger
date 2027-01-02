"""Tests étapes 6-7 : backtest walk-forward (rapport) et prédictions du jour.

Petits datasets, algorithmes rapides (xgboost + lightgbm), CatBoost exclu
pour la vitesse ; validé en config complète via la CLI en dry-run.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from src.backtest.walk_forward import run_backtest, simulate_book_odds
from src.models.predict_value import run_predict


def _cfg(tmp_path, n_windows=2) -> dict:
    return {
        "paths": {
            "models_dir": str(tmp_path / "models"),
            "reports_dir": str(tmp_path / "reports"),
            "raw_nhl_dir": str(tmp_path / "cache" / "nhl"),
            "raw_football_dir": str(tmp_path / "cache" / "football"),
            "raw_betclic_dir": str(tmp_path / "cache" / "betclic"),
        },
        "priorities": [
            {"sport": "nhl", "rank": 1},
            {"sport": "football", "rank": 2},
        ],
        "models": {
            "algorithms": ["xgboost", "lightgbm"],
            "calibration": {"method": "isotonic", "min_samples": 40},
            "ensemble": {"weights": {"xgboost": 0.5, "lightgbm": 0.5}},
            "random_state": 42,
            "nhl_targets": ["points_1plus", "goals_1plus"],
            "football_targets": ["home_win", "over_2_5"],
        },
        "backtest": {
            "initial_train_ratio": 0.5,
            "n_windows": n_windows,
            "purge_games": 1,
            "embargo_days": 1,
        },
        "decision": {
            "min_ev": 0.03,
            "min_probability": 0.10,
            "min_odds": 1.20,
            "max_odds": 15.0,
            "kelly_fraction": 0.10,
            "kelly_max_fraction_of_bankroll": 0.02,
            "bankroll": 1000.0,
            "overround_removal": "shin",
        },
        "betclic": {"matching": {"min_confidence": 0.90}},
        "nhl": {"feature_windows": [3, 5]},
        "football": {"feature_windows": [3]},
        "features": {"no_leakage": {"shift_games": 1, "min_history_games": 3}},
    }


def test_simulate_book_odds_shape_and_margin():
    rng = np.random.default_rng(0)
    odds = simulate_book_odds(np.full(1000, 0.5), rng)
    assert len(odds) == 1000
    assert (odds > 1.0).all()
    # Marge : cote moyenne légèrement inférieure à 1/0.5 = 2.0
    assert odds.mean() < 2.0


def test_run_backtest_dry_run_writes_report(tmp_path):
    from src.ingestion.nhl_api import generate_dry_run_dataset as nhl_dry
    from src.features.nhl_skaters import build_nhl_features, model_ready_rows
    from src.ingestion.nhl_api import save_dataset

    cfg = _cfg(tmp_path)
    # Pré-remplit le cache "live" pour que load_feature_tables(dry_run=False)
    # ne soit jamais appelé ; le backtest est lancé en dry_run=True mais on
    # vérifie quand même que les dossiers sont manipulables.
    games, logs = nhl_dry(n_games=40)
    feats = build_nhl_features(logs, games, windows=(3, 5))
    save_dataset(model_ready_rows(feats, (3, 5)), cfg["paths"]["models_dir"], "ignored")

    res = run_backtest(cfg, dry_run=True, n_estimators=60)
    report = res["report"]
    assert "Backtest walk-forward" in report
    assert "Aucune garantie de profit" in report
    assert "nhl/points_1plus" in report
    assert "football/home_win" in report
    report_file = tmp_path / "reports" / "backtest_summary.md"
    assert report_file.exists()
    for r in res["results"]:
        assert r["n"] > 0
        assert np.isfinite(r["log_loss"])
        assert r["n_bets"] >= 0


def test_backtest_bets_respect_kelly_cap(tmp_path):
    """Toute mise simulée est plafonnée à 2 % de la bankroll virtuelle."""

    cfg = _cfg(tmp_path)
    res = run_backtest(cfg, dry_run=True, n_estimators=60)
    for r in res["results"]:
        if r["total_stake"] > 0:
            # Plafond de mise agrégé : nombre de paris * 2 % de bankroll
            assert r["total_stake"] <= r["n_bets"] * 0.02 * 1000.0 + 1e-6


def test_run_predict_dry_run_export_and_unmatched(tmp_path):
    cfg = _cfg(tmp_path)
    cfg["models"]["nhl_targets"] = ["points_1plus"]
    cfg["models"]["football_targets"] = ["home_win", "draw", "away_win", "over_2_5"]
    res = run_predict(cfg, dry_run=True, n_estimators=60)
    preds = pd.read_csv(res["file"])
    assert len(preds) == res["rows"]
    required = {
        "event_id", "sport", "league", "start_time_utc", "market_type", "selection",
        "player_name", "line", "odds_decimal", "scraped_at_utc",
        "match_status", "p_calibrated", "ev", "stake", "recommendation",
    }
    assert required.issubset(preds.columns)
    # Règle d'or : les UNMATCHED ne sont jamais pariables.
    unm = preds[preds["recommendation"] == "UNMATCHED"]
    assert len(unm) >= 2  # ZZZ Unknown Player + sport sans modèle
    assert (unm["stake"] == 0).all()
    assert unm["p_calibrated"].isna().all()
    # Les value bets respectent les filtres de décision.
    vb = preds[preds["recommendation"] == "VALUE_BET"]
    assert (vb["ev"] > 0.03).all()
    assert (vb["stake"] > 0).all()
    assert (vb["stake"] <= 0.02 * 1000.0 + 1e-6).all()
    assert (vb["odds_decimal"] >= 1.20).all()
    # Probabilités calibrées dans (0, 1) pour les marchés appariés.
    matched = preds[preds["match_status"] == "MATCHED"]
    assert matched["p_calibrated"].dropna().between(0, 1).all()


def test_run_train_skips_missing_cache(tmp_path):
    """Sans cache live, train ne plante pas : il marque le sport en erreur."""
    from src.models.train_ensemble import run_train

    cfg = _cfg(tmp_path)
    cfg["models"]["nhl_targets"] = ["points_1plus"]
    cfg["models"]["football_targets"] = ["home_win"]
    res = run_train(cfg, dry_run=False)
    assert "error" in res["targets"]["nhl"]
    assert "error" in res["targets"]["football"]


def test_run_backtest_missing_cache_writes_empty_report(tmp_path):
    cfg = _cfg(tmp_path)
    res = run_backtest(cfg, dry_run=False)
    assert (tmp_path / "reports" / "backtest_summary.md").exists()
    assert res["results"] == []


def test_run_predict_live_requires_nhl_cache(tmp_path):
    """Sans cache NHL en mode live : erreur claire (pas de traceback pandas)."""
    cfg = _cfg(tmp_path)
    cache = tmp_path / "cache" / "betclic"
    cache.mkdir(parents=True)
    pd.DataFrame(
        {
            "event_id": ["E1"], "sport": ["nhl"], "league": ["NHL"],
            "start_time_utc": ["2027-01-02T20:00:00+00:00"], "market_type": ["player_points"],
            "selection": ["Over 0.5"], "player_name": ["Connor McDavid"], "line": ["0.5"],
            "odds_decimal": [1.9], "scraped_at_utc": ["2027-01-02T10:00:00+00:00"],
        }
    ).to_csv(cache / "betclic_markets_2027-01-02.csv", index=False)
    with pytest.raises(FileNotFoundError, match="Cache NHL absent"):
        run_predict(cfg, date="2027-01-02", dry_run=False, n_estimators=10)


def test_run_predict_football_1x2_probs_sum_to_one(tmp_path):
    cfg = _cfg(tmp_path)
    cfg["models"]["nhl_targets"] = []
    cfg["models"]["football_targets"] = ["home_win", "draw", "away_win"]
    res = run_predict(cfg, dry_run=True, n_estimators=60)
    preds = pd.read_csv(res["file"])
    one_x_two = preds[(preds["market_type"] == "1x2") & (preds["sport"] == "football")]
    assert len(one_x_two) > 0
    sums = one_x_two.groupby("event_id")["p_calibrated"].transform("sum")
    assert np.allclose(sums.to_numpy(), 1.0, atol=1e-6)
    # fair_prob (Shin) également normalisé par événement complet
    fair = one_x_two.dropna(subset=["fair_prob"])
    if len(fair):
        sums_f = fair.groupby("event_id")["fair_prob"].transform("sum")
        assert np.allclose(sums_f.to_numpy(), 1.0, atol=1e-6)
