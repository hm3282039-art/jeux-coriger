"""Validation temporelle stricte (walk-forward) et métriques hors-échantillon.

Garde-fou anti-fuite : le jeu d'entraînement ne contient jamais d'observations
postérieures ou simultanées au début du bloc de test ; un purge de matchs et un
embargo temporel sont appliqués à chaque frontière.
"""

from __future__ import annotations

from datetime import timedelta

import numpy as np
import pandas as pd


def time_series_splits(
    df: pd.DataFrame,
    time_col: str = "game_date_utc",
    initial_train_ratio: float = 0.50,
    n_windows: int = 5,
    purge_games: int = 1,
    embargo_days: int = 1,
) -> list[tuple[pd.Index, pd.Index]]:
    """Découpe chronologique expanding-window avec purge et embargo.

    Parameters
    ----------
    df : DataFrame contenant au moins ``time_col``, trié ou non.
    time_col : colonne timestamp/date utilisée pour l'ordre strict.
    initial_train_ratio : part initiale des observations affectées à l'entraînement.
    n_windows : nombre de blocs de test successifs.
    purge_games : nombre de lignes exclues juste avant chaque bloc de test.
    embargo_days : jours exclus après la fin de chaque bloc de test avant le bloc suivant.

    Returns
    -------
    Liste de ``(train_index, test_index)``, chaque index étant un ``pd.Index``
    d'étiquettes du DataFrame d'origine, strictement ordonné dans le temps.
    """
    if df.empty:
        raise ValueError("time_series_splits: DataFrame vide")
    if time_col not in df.columns:
        raise ValueError(f"time_series_splits: colonne '{time_col}' absente")
    if not 0.1 <= initial_train_ratio < 1.0:
        raise ValueError("initial_train_ratio doit être dans [0.1, 1.0)")
    if n_windows < 1:
        raise ValueError("n_windows doit être >= 1")
    if purge_games < 0 or embargo_days < 0:
        raise ValueError("purge_games et embargo_days doivent être >= 0")

    order = df.copy()
    order[time_col] = pd.to_datetime(order[time_col], utc=True, errors="coerce")
    if order[time_col].isna().any():
        raise ValueError(f"time_series_splits: dates invalides dans '{time_col}'")
    order = order.sort_values(time_col, kind="mergesort")
    n = len(order)
    train_end = int(n * initial_train_ratio)
    if train_end - purge_games < 1:
        raise ValueError("Jeu d'entraînement initial trop petit après purge")

    # Découpage du bloc restant en n_windows blocs temporels contigus
    remaining = n - train_end
    if remaining < n_windows:
        n_windows = remaining
    edges = np.linspace(train_end, n, n_windows + 1).round().astype(int)

    splits: list[tuple[pd.Index, pd.Index]] = []
    prev_end: int | None = None
    for i in range(n_windows):
        test_start, test_end = int(edges[i]), int(edges[i + 1])
        if test_end <= test_start:
            continue
        if prev_end is not None:
            test_start = max(test_start, prev_end)
            if test_end <= test_start:
                continue
        # Alignement de la frontière : aucun horodatage ne doit apparaître
        # à la fois dans le train et le test -> tout instant partagé part
        # intégralement côté test (le train ne garde que le strict antérieur).
        while test_start > 0 and order.iloc[test_start - 1][time_col] == order.iloc[test_start][time_col]:
            test_start -= 1
        if prev_end is not None and test_start < prev_end:
            continue  # alignement impossible sans chevauchement : fenêtre ignorée
        if test_start <= 0:
            continue
        test_part = order.iloc[test_start:test_end]
        test_min_time = test_part[time_col].min()

        # Purge en nombre de matchs + embargo en jours avant la frontière de test
        train_cut = max(0, test_start - purge_games)
        if embargo_days > 0:
            embargo_cut = test_min_time - timedelta(days=embargo_days)
            while train_cut > 0 and order.iloc[train_cut - 1][time_col] > embargo_cut:
                train_cut -= 1
        train_part = order.iloc[:train_cut]

        # Invariant anti-fuite : max(train) < min(test), avec embargo respecté.
        # Si l'embargo retire tout le train (données trop denses), la fenêtre
        # est ignorée — ce n'est pas une fuite.
        if train_part.empty:
            continue
        if train_part[time_col].max() >= test_min_time:
            raise AssertionError("Fuite temporelle détectée dans time_series_splits")
        if embargo_days > 0 and train_part[time_col].max() + timedelta(days=embargo_days) > test_min_time:
            raise AssertionError("Embargo temporel violé dans time_series_splits")
        prev_end = test_end
        splits.append((train_part.index, test_part.index))
    return splits


def brier_score(y_true: np.ndarray, y_prob: np.ndarray) -> float:
    """Brier score (MSE des probabilités), plus bas = meilleur."""
    y_true = np.asarray(y_true, dtype=float)
    y_prob = np.asarray(y_prob, dtype=float)
    if y_true.shape != y_prob.shape:
        raise ValueError("Formes incompatibles pour le Brier score")
    return float(np.mean((y_prob - y_true) ** 2))


def log_loss(y_true: np.ndarray, y_prob: np.ndarray, eps: float = 1e-12) -> float:
    """Log-loss binaire, plus bas = meilleur."""
    y_true = np.asarray(y_true, dtype=float)
    y_prob = np.clip(np.asarray(y_prob, dtype=float), eps, 1 - eps)
    if y_true.shape != y_prob.shape:
        raise ValueError("Formes incompatibles pour la log-loss")
    return float(-np.mean(y_true * np.log(y_prob) + (1 - y_true) * np.log(1 - y_prob)))


def expected_calibration_error(
    y_true: np.ndarray, y_prob: np.ndarray, n_bins: int = 10
) -> float:
    """ECE : écart moyen pondéré entre probabilité prédite et fréquence observée."""
    y_true = np.asarray(y_true, dtype=float)
    y_prob = np.asarray(y_prob, dtype=float)
    if len(y_true) == 0:
        return float("nan")
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    idx = np.clip(np.digitize(y_prob, bins) - 1, 0, n_bins - 1)
    ece = 0.0
    for b in range(n_bins):
        mask = idx == b
        if mask.any():
            ece += mask.mean() * abs(y_true[mask].mean() - y_prob[mask].mean())
    return float(ece)


def equity_and_drawdown(returns: np.ndarray) -> tuple[np.ndarray, float]:
    """Courbe d'equity (base 1.0) et drawdown maximum à partir de rendements nets."""
    r = np.asarray(returns, dtype=float)
    equity = np.concatenate([[1.0], np.cumprod(1.0 + r)])
    peak = np.maximum.accumulate(equity)
    drawdown = np.where(peak > 0, (equity - peak) / peak, 0.0)
    return equity, float(abs(drawdown.min()))


def compute_metrics(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    stakes: np.ndarray | None = None,
    net_returns: np.ndarray | None = None,
    ev: np.ndarray | None = None,
) -> dict[str, float]:
    """Calcule l'ensemble des métriques exigées (hors-échantillon)."""
    y_true = np.asarray(y_true, dtype=float)
    y_prob = np.asarray(y_prob, dtype=float)
    out = {
        "n": int(len(y_true)),
        "log_loss": log_loss(y_true, y_prob),
        "brier_score": brier_score(y_true, y_prob),
        "ece": expected_calibration_error(y_true, y_prob),
    }
    if ev is not None:
        out["ev_mean"] = float(np.mean(ev))
    if stakes is not None and len(stakes) == len(y_true):
        out["total_stake"] = float(np.sum(stakes))
    if net_returns is not None and len(net_returns) > 0:
        _, mdd = equity_and_drawdown(net_returns)
        out["roi"] = float(np.sum(net_returns) / max(np.sum(stakes), 1e-12)) if stakes is not None else float(np.sum(net_returns))
        out["max_drawdown"] = mdd
    return out


def summarize_backtest(
    results: list[dict], output_md: str | None = None
) -> str:
    """Agrège les métriques par priorité et écrit un rapport Markdown local."""
    lines = [
        "# Backtest walk-forward — résumé",
        "",
        "> Aucune garantie de profit. Résultats simulés hors-échantillon, sans frais réels.",
        "",
        "| Priorité | Marché | n | Paris | LogLoss | Brier | ECE | EV moyen | ROI simulé | Max DD |",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for r in results:
        lines.append(
            f"| {r.get('priority', 'n/a')} | {r.get('market', 'n/a')} | {r.get('n', 0)} | "
            f"{r.get('n_bets', 0)} | "
            f"{r.get('log_loss', float('nan')):.4f} | {r.get('brier_score', float('nan')):.4f} | "
            f"{r.get('ece', float('nan')):.4f} | {r.get('ev_mean', float('nan')):.4f} | "
            f"{r.get('roi', float('nan')):.4f} | {r.get('max_drawdown', float('nan')):.4f} |"
        )
    report = "\n".join(lines) + "\n"
    if output_md:
        from pathlib import Path

        path = Path(output_md)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(report, encoding="utf-8")
    return report


def simulate_book_odds(
    p_public: np.ndarray,
    rng: np.random.Generator,
    margin: float = 0.06,
    noise: float = 0.05,
) -> np.ndarray:
    """Cotes d'un bookmaker « public » simulé (fixtures offline uniquement).

    Ancrage : probabilité publique (prior antérieur, sans fuite) perturbée par
    un bruit gaussien, avec marge (overround) appliquée. Le modèle doit gagner
    son EV en étant meilleur que le prior public — jamais en regardant le
    résultat du match.
    """
    p = np.clip(np.asarray(p_public, dtype=float), 0.02, 0.97)
    p_book = np.clip(p * rng.normal(1.0, noise, size=p.shape), 0.02, 0.97)
    return np.round(1.0 / (p_book * (1.0 + margin)), 3)


def _public_prior(d: pd.DataFrame, target_col: str, min_periods: int = 50) -> np.ndarray:
    """Prior « public » : moyenne expanding du target, shift(1) -> sans fuite."""
    s = d[target_col].astype(float)
    prior = s.shift(1).expanding(min_periods=min_periods).mean()
    prior = prior.fillna(s.mean()).clip(0.05, 0.95)
    return prior.to_numpy(dtype=float)


def run_backtest(cfg: dict, dry_run: bool = False, n_estimators: int = 200) -> dict:
    """Étape 6 : backtest walk-forward EV/ROI + rapport ``backtest_summary.md``.

    Les cotes proviennent du bookmaker simulé en dry-run (prior public bruité
    + marge) ; en live elles devront venir des marchés Betclic appariés
    (``match_status == 'MATCHED'``), jamais devinées.
    """
    # Imports paresseux pour éviter toute importation circulaire.
    import pandas as pd

    from src.models.predict_value import select_value_bets, simulate_pnl
    from src.models.train_ensemble import DISCLAIMER, load_feature_tables, walk_forward_eval

    dec = cfg.get("decision", {})
    bankroll = float(dec.get("bankroll", 1000.0))
    rng = np.random.default_rng(int(cfg.get("models", {}).get("random_state", 42)))
    priority_rank = {p.get("sport"): p.get("rank") for p in cfg.get("priorities", [])}

    results: list[dict] = []
    detail: dict[str, dict] = {}
    for sport, targets in (
        ("nhl", cfg.get("models", {}).get("nhl_targets", [])),
        ("football", cfg.get("models", {}).get("football_targets", [])),
    ):
        try:
            tables = load_feature_tables(sport, cfg, dry_run=dry_run)
        except FileNotFoundError:
            # Sport non ingéré (cache absent) : marché ignoré du backtest.
            detail[f"{sport}"] = {"error": "cache absent : lancer `ingest --sport ...` d'abord"}
            continue
        ready = tables["ready"].copy()
        ready["game_date_utc"] = pd.to_datetime(ready["game_date_utc"], utc=True, errors="coerce")
        ready = ready.sort_values("game_date_utc", kind="mergesort").reset_index(drop=True)
        cols = tables["feature_cols"]
        id_cols = [c for c in ("game_id", "player_id", "player_name", "home_team", "away_team") if c in ready.columns]
        for t in targets:
            col = f"target_{t}"
            if col not in ready.columns or ready.empty:
                continue
            res = walk_forward_eval(ready, cols, col, cfg, n_estimators=n_estimators, id_cols=id_cols)
            preds = res["predictions"]
            if preds.empty:
                continue
            odds = simulate_book_odds(_public_prior(ready, col), rng)
            preds["odds_decimal"] = odds[preds["row_pos"].to_numpy(dtype=int)]
            preds["match_status"] = "MATCHED"
            bets = select_value_bets(
                preds,
                min_ev=float(dec.get("min_ev", 0.03)),
                min_probability=float(dec.get("min_probability", 0.10)),
                min_odds=float(dec.get("min_odds", 1.20)),
                max_odds=float(dec.get("max_odds", 15.0)),
                kelly_fraction=float(dec.get("kelly_fraction", 0.10)),
                max_fraction_of_bankroll=float(dec.get("kelly_max_fraction_of_bankroll", 0.02)),
                bankroll=bankroll,
            )
            bets = bets.sort_values(["fold", "row_pos"], kind="mergesort").reset_index(drop=True)
            bets["won"] = bets["y_true"].astype(int) == 1
            net = simulate_pnl(bets)
            returns = net / bankroll
            _, mdd = equity_and_drawdown(returns)
            total_stake = float(bets["stake"].sum()) if len(bets) else 0.0
            roi = float(net.sum() / total_stake) if total_stake > 0 else float("nan")
            results.append(
                {
                    "priority": priority_rank.get(sport, "?"),
                    "market": f"{sport}/{t}",
                    "n": int(res["metrics"]["n"]),
                    "n_bets": int(len(bets)),
                    "log_loss": res["metrics"]["log_loss"],
                    "brier_score": res["metrics"]["brier_score"],
                    "ece": res["metrics"]["ece"],
                    "ev_mean": float(preds["p_calibrated"].mul(preds["odds_decimal"]).sub(1.0).mean()),
                    "roi": roi,
                    "max_drawdown": mdd,
                    "total_stake": total_stake,
                    "net": float(net.sum()) if len(net) else 0.0,
                }
            )
            detail[f"{sport}/{t}"] = {
                "bets": bets[
                    ["game_date_utc", "market_type" if "market_type" in bets.columns else "row_pos",
                     "p_calibrated", "odds_decimal", "ev", "stake", "won"]
                ].to_dict("records") if len(bets) else [],
                "windows": res["windows"],
            }

    report_dir = cfg["paths"].get("reports_dir", "./reports")
    report_path = f"{report_dir}/backtest_summary.md"
    report = summarize_backtest(results, output_md=report_path)
    return {"report_file": report_path, "report": report, "results": results, "detail": detail, "disclaimer": DISCLAIMER}
