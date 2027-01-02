"""Tests étape 5 : ensemble XGB/LGBM, calibration isotonic/Platt, walk-forward.

Les tests utilisent de petits datasets synthétiques et excluent CatBoost
(vitesse) ; la config complète est validée via la CLI en dry-run.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from src.models.train_ensemble import (
    CalibratedEnsemble,
    EnsembleModel,
    fit_calibrated_ensemble,
    walk_forward_eval,
)


def _cfg(**overrides) -> dict:
    cfg = {
        "backtest": {
            "initial_train_ratio": 0.5,
            "n_windows": 2,
            "purge_games": 1,
            "embargo_days": 1,
        },
        "models": {
            "algorithms": ["xgboost", "lightgbm"],
            "calibration": {"method": "isotonic", "min_samples": 40},
            "ensemble": {"weights": {"xgboost": 0.5, "lightgbm": 0.5}},
            "random_state": 42,
        },
    }
    for k, v in overrides.items():
        if isinstance(v, dict) and k in cfg:
            cfg[k].update(v)
        else:
            cfg[k] = v
    return cfg


def _small_frame(n=400, seed=0) -> pd.DataFrame:
    """Jeu synthétique : signal réel sur f_skill + bruit, dates croissantes."""
    rng = np.random.default_rng(seed)
    start = pd.Timestamp("2024-11-01", tz="UTC")
    skill = rng.uniform(0.2, 0.8, size=n)
    return pd.DataFrame(
        {
            "game_id": np.arange(n),
            "game_date_utc": start
            + pd.to_timedelta(np.arange(n) * 2, unit="h")
            + pd.to_timedelta(rng.integers(0, 90, size=n), unit="m"),
            "player_name": [f"P{rng.integers(0, 40)}" for _ in range(n)],
            "f_skill": skill,
            "f_noise": rng.normal(size=n),
            "f_nan_col": np.where(rng.random(n) < 0.2, np.nan, 1.0),
            "target": (rng.random(n) < skill * 0.8).astype(int),
        }
    )


def test_fit_calibrated_ensemble_isotonic():
    df = _small_frame()
    inner = df.iloc[:250]
    cal = df.iloc[250:320]
    model = fit_calibrated_ensemble(
        inner[["f_skill", "f_noise", "f_nan_col"]], inner["target"],
        cal[["f_skill", "f_noise", "f_nan_col"]], cal["target"],
        _cfg()["models"],
    )
    assert isinstance(model, CalibratedEnsemble)
    assert model.calibrator is not None
    p = model.predict_proba(df.iloc[:50][["f_skill", "f_noise", "f_nan_col"]])
    assert len(p) == 50
    assert np.all((p > 0) & (p < 1))
    assert np.all(np.isfinite(p))


def test_fit_calibrated_ensemble_platt():
    df = _small_frame()
    inner = df.iloc[:250]
    cal = df.iloc[250:320]
    cfg = _cfg()
    cfg["models"]["calibration"]["method"] = "platt"
    model = fit_calibrated_ensemble(
        inner[["f_skill", "f_noise"]], inner["target"],
        cal[["f_skill", "f_noise"]], cal["target"],
        cfg["models"],
    )
    p = model.predict_proba(df.iloc[:50][["f_skill", "f_noise"]])
    assert np.all((p > 0) & (p < 1))


def test_ensemble_weighted_average_matches_manual():
    """Moyenne pondérée : probabilité = somme(w_i * p_i) / somme(w)."""
    df = _small_frame()
    cfg = _cfg()
    inner, cal = df.iloc[:250], df.iloc[250:320]
    model = fit_calibrated_ensemble(
        inner[["f_skill"]], inner["target"], cal[["f_skill"]], cal["target"], cfg["models"],
    )
    assert isinstance(model.base, EnsembleModel)
    p = model.base.predict_proba(df.iloc[:10][["f_skill"]])
    manual = np.zeros(10)
    for name, est in model.base.estimators.items():
        manual += model.base.weights[name] * est.predict_proba(df.iloc[:10][["f_skill"]])[:, 1]
    manual /= sum(model.base.weights.values())
    assert p == pytest.approx(np.clip(manual, 1e-6, 1 - 1e-6))


def test_walk_forward_eval_no_future_training():
    df = _small_frame(600)
    df = df.sort_values("game_date_utc", kind="mergesort").reset_index(drop=True)
    cols = ["f_skill", "f_noise", "f_nan_col"]
    res = walk_forward_eval(df, cols, "target", _cfg(), id_cols=["player_name"])
    m = res["metrics"]
    assert m["n"] > 0
    assert 0.0 < m["log_loss"] < 5.0
    assert 0.0 <= m["brier_score"] <= 1.0
    assert 0.0 <= m["ece"] <= 1.0
    # Anti-fuite : pour chaque fenêtre, max(train) strictement < min(test).
    for w in res["windows"]:
        if w.get("skipped"):
            continue
        assert pd.Timestamp(w["train_max_time"]) < pd.Timestamp(w["test_min_time"])
    preds = res["predictions"]
    assert len(preds) == m["n"]
    assert preds["p_calibrated"].between(0, 1).all()
    assert preds["y_true"].isin([0, 1]).all()


def test_walk_forward_eval_single_class_train_does_not_crash():
    df = _small_frame(300)
    df["target"] = 0  # dégénéré : une seule classe
    res = walk_forward_eval(df, ["f_skill", "f_noise"], "target", _cfg())
    assert res["metrics"]["n"] >= 0  # fenêtres potentiellement sautées, mais pas de crash
