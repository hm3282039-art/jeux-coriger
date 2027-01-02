"""Entraînement ensemble XGBoost / LightGBM / CatBoost + calibration (étape 5).

- 3 algorithmes gradient-boosting ; probabilité finale = moyenne pondérée.
- Calibration Isotonic ou Platt (régression logistique) sur un bloc
  chronologique dédié, toujours antérieur au bloc de test walk-forward.
- Métriques hors-échantillon : LogLoss, Brier, ECE (src/backtest/walk_forward.py).
- Anti-fuite stricte : les features sont prior-only (étape 4) et la
  validation utilise ``time_series_splits`` avec purge + embargo.

Aucune garantie de profit : les métriques sont des estimations hors-échantillon.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from src.backtest.walk_forward import (
    brier_score,
    expected_calibration_error,
    log_loss,
    time_series_splits,
)
from src.features.common import as_utc

SUPPORTED_ALGORITHMS = ("xgboost", "lightgbm", "catboost")

DISCLAIMER = (
    "Aucune garantie de profit. Métriques hors-échantillon (walk-forward, purge+embargo) ; "
    "EV / Kelly indicatifs, sans frais ni limites réelles du bookmaker."
)

DEFAULT_ID_COLS = ["game_id", "player_id", "player_name", "team", "opponent", "home_team", "away_team"]


def make_estimator(algorithm: str, random_state: int = 42, n_estimators: int = 200):
    """Construit un estimateur gradient-boosting binaire (import paresseux)."""
    if algorithm == "xgboost":
        from xgboost import XGBClassifier

        return XGBClassifier(
            n_estimators=n_estimators,
            max_depth=4,
            learning_rate=0.05,
            subsample=0.9,
            colsample_bytree=0.9,
            reg_lambda=1.0,
            objective="binary:logistic",
            eval_metric="logloss",
            tree_method="hist",
            random_state=random_state,
            n_jobs=-1,
            verbosity=0,
        )
    if algorithm == "lightgbm":
        from lightgbm import LGBMClassifier

        return LGBMClassifier(
            n_estimators=n_estimators,
            num_leaves=31,
            learning_rate=0.05,
            subsample=0.9,
            subsample_freq=1,
            colsample_bytree=0.9,
            random_state=random_state,
            n_jobs=-1,
            verbose=-1,
        )
    if algorithm == "catboost":
        from catboost import CatBoostClassifier

        return CatBoostClassifier(
            iterations=n_estimators,
            depth=4,
            learning_rate=0.05,
            loss_function="Logloss",
            random_seed=random_state,
            verbose=False,
            allow_writing_files=False,
            thread_count=-1,
        )
    raise ValueError(f"Algorithme non supporté : {algorithm} (attendu parmi {SUPPORTED_ALGORITHMS})")


class ConstantModel:
    """Modèle dégénéré (une seule classe observée) : probabilité constante.

    Respecte la convention sklearn : matrice ``(n, 2)`` [1-p, p].
    """

    def __init__(self, p: float):
        self.p = float(np.clip(p, 0.0, 1.0))

    def predict_proba(self, X: Any) -> np.ndarray:
        p = np.full(len(X), self.p, dtype=float)
        return np.column_stack([1.0 - p, p])


class EnsembleModel:
    """Moyenne pondérée des probabilités de plusieurs gradient-boosting."""

    def __init__(
        self,
        estimators: dict[str, Any],
        weights: dict[str, float],
        feature_cols: list[str],
    ):
        if not estimators:
            raise ValueError("EnsembleModel : aucun estimateur fourni")
        self.estimators = estimators
        self.weights = {k: float(weights.get(k, 1.0)) for k in estimators}
        self.feature_cols = list(feature_cols)

    def predict_proba(self, X: pd.DataFrame) -> np.ndarray:
        missing = [c for c in self.feature_cols if c not in X.columns]
        if missing:
            raise ValueError(f"Colonnes de features manquantes : {missing}")
        sub = X[self.feature_cols].astype(float)
        total_w = sum(self.weights.values())
        if total_w <= 0:
            raise ValueError("Poids d'ensemble invalides (somme <= 0)")
        p = np.zeros(len(sub), dtype=float)
        for name, est in self.estimators.items():
            w = self.weights.get(name, 0.0)
            if w <= 0:
                continue
            proba = est.predict_proba(sub)
            p += w * proba[:, 1]
        p /= total_w
        return np.clip(p, 1e-6, 1.0 - 1e-6)


class CalibratedEnsemble:
    """Ensemble + calibrateur probabiliste (isotonic ou Platt)."""

    def __init__(self, base: EnsembleModel, calibrator: Any = None, method: str | None = None):
        self.base = base
        self.calibrator = calibrator
        self.method = method
        self.feature_cols = base.feature_cols

    def predict_proba(self, X: pd.DataFrame) -> np.ndarray:
        p = self.base.predict_proba(X)
        if self.calibrator is None:
            return p
        if self.method == "isotonic":
            p = self.calibrator.predict(p)
        elif self.method == "platt":
            p = self.calibrator.predict_proba(p.reshape(-1, 1))[:, 1]
        return np.clip(np.asarray(p, dtype=float), 1e-6, 1.0 - 1e-6)


def fit_ensemble(
    X: pd.DataFrame,
    y: pd.Series | np.ndarray,
    algorithms: list[str],
    weights: dict[str, float] | None = None,
    random_state: int = 42,
    n_estimators: int = 200,
) -> EnsembleModel:
    """Entraîne chaque algorithme sur ``(X, y)`` et retourne l'ensemble pondéré."""
    y_arr = np.asarray(y, dtype=int)
    if len(y_arr) == 0:
        raise ValueError("fit_ensemble : jeu d'entraînement vide")
    algorithms = [a for a in algorithms if a in SUPPORTED_ALGORITHMS]
    if not algorithms:
        raise ValueError(f"Aucun algorithme valide parmi {algorithms}")
    estimators: dict[str, Any] = {}
    if y_arr.min() == y_arr.max():
        # Une seule classe : modèle constant (base rate), pas de boosting.
        estimators["constant"] = ConstantModel(y_arr.mean())
        weights = {"constant": 1.0}
    else:
        for algo in algorithms:
            est = make_estimator(algo, random_state=random_state, n_estimators=n_estimators)
            est.fit(X, y_arr)
            estimators[algo] = est
    return EnsembleModel(estimators, weights or {}, list(X.columns))


def fit_calibrator(p_raw: np.ndarray, y: np.ndarray, method: str = "isotonic"):
    """Calibrateur Isotonic ou Platt ajusté sur un bloc dédié (jamais le test)."""
    p = np.asarray(p_raw, dtype=float)
    y_arr = np.asarray(y, dtype=int)
    if len(p) == 0 or y_arr.min() == y_arr.max():
        return None
    if method == "isotonic":
        from sklearn.isotonic import IsotonicRegression

        cal = IsotonicRegression(out_of_bounds="clip", y_min=0.0, y_max=1.0)
        cal.fit(p, y_arr)
        return cal
    if method == "platt":
        from sklearn.linear_model import LogisticRegression

        cal = LogisticRegression()
        cal.fit(p.reshape(-1, 1), y_arr)
        return cal
    raise ValueError(f"Méthode de calibration inconnue : {method}")


def fit_calibrated_ensemble(
    X_train: pd.DataFrame,
    y_train: pd.Series | np.ndarray,
    X_cal: pd.DataFrame,
    y_cal: pd.Series | np.ndarray,
    models_cfg: dict[str, Any],
    n_estimators: int = 200,
) -> CalibratedEnsemble:
    """Entraîne l'ensemble puis le calibrateur sur le bloc de calibration."""
    algorithms = list(models_cfg.get("algorithms", SUPPORTED_ALGORITHMS))
    weights = models_cfg.get("ensemble", {}).get("weights", {}) or {}
    random_state = int(models_cfg.get("random_state", 42))
    method = str(models_cfg.get("calibration", {}).get("method", "isotonic")).lower()
    base = fit_ensemble(
        X_train, y_train, algorithms, weights=weights,
        random_state=random_state, n_estimators=n_estimators,
    )
    calibrator = None
    if len(X_cal) > 0:
        calibrator = fit_calibrator(base.predict_proba(X_cal), np.asarray(y_cal), method=method)
    return CalibratedEnsemble(base, calibrator, method if calibrator is not None else None)


def _chronological_calibration_split(train: pd.DataFrame, cal_ratio: float = 0.25) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Découpe chronologique interne : calibration = dernier bloc du train."""
    cal_size = max(int(len(train) * cal_ratio), 1)
    cal_size = min(cal_size, max(len(train) // 2, 1))
    return train.iloc[: len(train) - cal_size], train.iloc[len(train) - cal_size :]


def walk_forward_eval(
    df: pd.DataFrame,
    feature_cols: list[str],
    target_col: str,
    cfg: dict[str, Any],
    n_estimators: int = 200,
    id_cols: list[str] | None = None,
) -> dict[str, Any]:
    """Validation walk-forward : entraîne/calibre/pred par bloc temporel.

    Retourne les métriques poolées hors-échantillon (calibrées et brutes),
    le détail par fenêtre et les prédictions de test (avec ``row_pos`` pour
    réaligner les cotes/bookmaker dans le backtest).
    """
    if target_col not in df.columns:
        raise ValueError(f"Target absente : {target_col}")
    d = df.copy()
    d["game_date_utc"] = as_utc(d["game_date_utc"])
    d = d.sort_values("game_date_utc", kind="mergesort").reset_index(drop=True)

    bt = cfg.get("backtest", {})
    models_cfg = cfg.get("models", {})
    splits = time_series_splits(
        d,
        time_col="game_date_utc",
        initial_train_ratio=float(bt.get("initial_train_ratio", 0.50)),
        n_windows=int(bt.get("n_windows", 5)),
        purge_games=int(bt.get("purge_games", 1)),
        embargo_days=int(bt.get("embargo_days", 1)),
    )
    ids = [c for c in (id_cols or DEFAULT_ID_COLS) if c in d.columns]

    y_all, praw_all, pcal_all = [], [], []
    windows: list[dict[str, Any]] = []
    preds: list[pd.DataFrame] = []
    for k, (tr_idx, te_idx) in enumerate(splits, start=1):
        train = d.loc[tr_idx]
        test = d.loc[te_idx]
        if len(train) < 100 or len(test) == 0:
            windows.append({"fold": k, "n_train": len(train), "n_test": len(test), "skipped": True})
            continue
        inner, calib = _chronological_calibration_split(train)
        model = fit_calibrated_ensemble(
            inner[feature_cols], inner[target_col].astype(int),
            calib[feature_cols], calib[target_col].astype(int),
            models_cfg, n_estimators=n_estimators,
        )
        p_raw = model.base.predict_proba(test[feature_cols])
        p_cal = model.predict_proba(test[feature_cols])
        y = test[target_col].astype(int).to_numpy()
        y_all.append(y)
        praw_all.append(p_raw)
        pcal_all.append(p_cal)
        windows.append(
            {
                "fold": k,
                "n_train": len(train),
                "n_cal": len(calib),
                "n_test": len(test),
                "calibrated": model.calibrator is not None,
                "log_loss": log_loss(y, p_cal),
                "brier_score": brier_score(y, p_cal),
                "ece": expected_calibration_error(y, p_cal),
                "train_max_time": str(train["game_date_utc"].max()),
                "test_min_time": str(test["game_date_utc"].min()),
            }
        )
        out = test[ids].copy() if ids else pd.DataFrame(index=test.index)
        out.insert(0, "row_pos", test.index.to_numpy())
        out["fold"] = k
        out["game_date_utc"] = test["game_date_utc"].to_numpy()
        out["y_true"] = y
        out["p_raw"] = p_raw
        out["p_calibrated"] = p_cal
        preds.append(out)

    if not y_all:
        return {
            "metrics": {"n": 0, "log_loss": float("nan"), "brier_score": float("nan"), "ece": float("nan")},
            "metrics_raw": {"n": 0, "log_loss": float("nan"), "brier_score": float("nan"), "ece": float("nan")},
            "windows": windows,
            "predictions": pd.DataFrame(),
        }
    y = np.concatenate(y_all)
    p_raw = np.concatenate(praw_all)
    p_cal = np.concatenate(pcal_all)
    return {
        "metrics": {
            "n": int(len(y)),
            "log_loss": log_loss(y, p_cal),
            "brier_score": brier_score(y, p_cal),
            "ece": expected_calibration_error(y, p_cal),
        },
        "metrics_raw": {
            "n": int(len(y)),
            "log_loss": log_loss(y, p_raw),
            "brier_score": brier_score(y, p_raw),
            "ece": expected_calibration_error(y, p_raw),
        },
        "windows": windows,
        "predictions": pd.concat(preds, ignore_index=True) if preds else pd.DataFrame(),
    }


def _final_model(ready: pd.DataFrame, feature_cols: list[str], target_col: str, cfg: dict[str, Any], n_estimators: int = 200) -> tuple[CalibratedEnsemble, dict[str, Any]]:
    """Modèle final : entraînement sur ~80 % du passé, calibration sur les 20 % suivants."""
    d = ready.sort_values("game_date_utc", kind="mergesort").reset_index(drop=True)
    cut = max(int(len(d) * 0.8), 1)
    train, calib = d.iloc[:cut], d.iloc[cut:]
    model = fit_calibrated_ensemble(
        train[feature_cols], train[target_col].astype(int),
        calib[feature_cols], calib[target_col].astype(int),
        cfg.get("models", {}), n_estimators=n_estimators,
    )
    meta = {
        "target": target_col,
        "rows": int(len(d)),
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "calibration_method": model.method,
        "algorithms": sorted(model.base.estimators.keys()),
    }
    return model, meta


def load_feature_tables(sport: str, cfg: dict[str, Any], dry_run: bool = False) -> dict[str, Any]:
    """Charge (ou construit en dry-run) la table de features d'un sport."""
    from src.features.football_features import (
        build_football_features,
        feature_columns as fb_feature_columns,
        model_ready_rows as fb_model_ready,
    )
    from src.features.nhl_skaters import (
        build_nhl_features,
        feature_columns as nhl_feature_columns,
        model_ready_rows as nhl_model_ready,
    )

    paths = cfg["paths"]
    if sport == "nhl":
        if dry_run:
            from src.ingestion.nhl_api import generate_dry_run_dataset

            games, logs = generate_dry_run_dataset()
        else:
            raw = Path(paths.get("raw_nhl_dir", "./cache/nhl"))
            games = pd.read_parquet(raw / "nhl_games.parquet")
            logs = pd.read_parquet(raw / "nhl_skater_game_logs.parquet")
        feats = build_nhl_features(logs, games)
        return {
            "features": feats,
            "ready": nhl_model_ready(feats),
            "feature_cols": nhl_feature_columns(feats),
        }
    if sport == "football":
        if dry_run:
            from src.ingestion.football_data import generate_dry_run_dataset

            matches = generate_dry_run_dataset()
        else:
            raw = Path(paths.get("raw_football_dir", "./cache/football"))
            matches = pd.read_parquet(raw / "football_matches.parquet")
        feats = build_football_features(matches)
        return {
            "features": feats,
            "ready": fb_model_ready(feats),
            "feature_cols": fb_feature_columns(feats),
        }
    raise ValueError(f"Sport non supporté pour l'entraînement : {sport}")


def run_train(cfg: dict[str, Any], dry_run: bool = False, n_estimators: int = 200) -> dict[str, Any]:
    """Point d'entrée CLI ``train`` : ensemble calibré par cible, modèles sauvegardés."""
    models_dir = Path(cfg["paths"].get("models_dir", "./models"))
    models_dir.mkdir(parents=True, exist_ok=True)
    summary: dict[str, Any] = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "dry_run": dry_run,
        "disclaimer": DISCLAIMER,
        "targets": {},
    }
    for sport in ("nhl", "football"):
        try:
            tables = load_feature_tables(sport, cfg, dry_run=dry_run)
        except FileNotFoundError as exc:
            # Sport non ingéré (cache absent) : on l'ignore au lieu de planter.
            summary["targets"][f"{sport}"] = {
                "error": (
                    f"cache {sport} absent ({exc.filename}) : lancer "
                    f"`ingest --sport {sport}` d'abord, ou utiliser --dry-run"
                )
            }
            LOG_SAFE(f"{sport} : cache absent -> ignoré")
            continue
        ready = tables["ready"]
        cols = tables["feature_cols"]
        if ready.empty:
            summary["targets"][f"{sport}"] = {"error": "aucune ligne exploitable (historique insuffisant)"}
            continue
        id_cols = [c for c in DEFAULT_ID_COLS if c in ready.columns]
        targets = cfg.get("models", {}).get(f"{sport}_targets", [])
        for t in targets:
            col = f"target_{t}"
            if col not in ready.columns:
                summary["targets"][f"{sport}/{t}"] = {"error": f"colonne absente : {col}"}
                continue
            res = walk_forward_eval(ready, cols, col, cfg, n_estimators=n_estimators, id_cols=id_cols)
            final, meta = _final_model(ready, cols, col, cfg, n_estimators=n_estimators)
            model_path = models_dir / f"{sport}_{t}.joblib"
            joblib.dump({"feature_cols": cols, "model": final, "meta": meta}, model_path)
            entry = {
                "rows": int(len(ready)),
                "features": len(cols),
                "model_file": str(model_path),
                "windows": res["windows"],
                **{f"test_{k}": v for k, v in res["metrics"].items()},
                **{f"test_raw_{k}": v for k, v in res["metrics_raw"].items()},
            }
            summary["targets"][f"{sport}/{t}"] = entry
            LOG_SAFE(f"train {sport}/{t} : n={res['metrics']['n']} log_loss={res['metrics']['log_loss']:.4f} "
                     f"brier={res['metrics']['brier_score']:.4f} ece={res['metrics']['ece']:.4f} "
                     f"(raw log_loss={res['metrics_raw']['log_loss']:.4f})")
    out_path = models_dir / "train_summary.json"
    out_path.write_text(
        json.dumps(summary, ensure_ascii=False, indent=2, default=str), encoding="utf-8"
    )
    summary["summary_file"] = str(out_path)
    return summary


def LOG_SAFE(message: str) -> None:
    """Log simple sans dépendance au logger CLI."""
    print(f"[train] {message}")


def load_model(path: str | Path) -> dict[str, Any]:
    """Charge un modèle sauvegardé (dict avec 'model' et 'feature_cols')."""
    return joblib.load(path)


__all__ = [
    "SUPPORTED_ALGORITHMS",
    "DISCLAIMER",
    "ConstantModel",
    "EnsembleModel",
    "CalibratedEnsemble",
    "make_estimator",
    "fit_ensemble",
    "fit_calibrator",
    "fit_calibrated_ensemble",
    "walk_forward_eval",
    "load_feature_tables",
    "run_train",
    "load_model",
]
