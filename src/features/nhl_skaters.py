"""Features NHL « pointeurs » strictement antérieures au match.

Toutes les agrégations rolling utilisent ``shift(1)`` puis une fenêtre
``{3, 5, 10, 20}`` : une ligne ne contient que des informations disponibles
**avant** le match courant. Aucun objectif (target) n'est utilisé comme feature.

Targets produits (classification calibrée + régression optionnelle) :
    target_points_1plus, target_goals_1plus, target_assists_1plus,
    target_points, target_goals, target_assists, target_shots, target_toi_min.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from src.features.common import add_rolling_features, as_utc, prior_games_count
from src.ingestion.nhl_api import SKATER_LOG_COLUMNS, save_dataset

NHL_FEATURE_WINDOWS = (3, 5, 10, 20)
MIN_HISTORY_GAMES = 3

TARGET_COLUMNS = [
    "target_points_1plus",
    "target_goals_1plus",
    "target_assists_1plus",
    "target_points",
    "target_goals",
    "target_assists",
    "target_shots",
    "target_toi_min",
]

BASE_COLUMNS = [
    "game_id", "game_date_utc", "season", "player_id", "player_name", "team",
    "opponent", "home_away", "toi_seconds", "pp_toi_seconds", "shots", "goals",
    "assists", "primary_assists", "points",
]


def _prepare(logs: pd.DataFrame) -> pd.DataFrame:
    df = logs.copy()
    missing = [c for c in BASE_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Colonnes manquantes dans les logs patineurs : {missing}")
    df["game_date_utc"] = as_utc(df["game_date_utc"])
    df["toi_min"] = df["toi_seconds"].astype(float) / 60.0
    df["pp_toi_min"] = df["pp_toi_seconds"].astype(float) / 60.0
    shots = df["shots"].astype(float)
    df["shooting_pct"] = np.where(shots > 0, df["goals"].astype(float) / shots.replace(0.0, np.nan), np.nan)
    fo_total = df["faceoffs_won"].astype(float) + df["faceoffs_lost"].astype(float)
    df["faceoff_pct"] = np.where(fo_total > 0, df["faceoffs_won"].astype(float) / fo_total.replace(0.0, np.nan), np.nan)
    df = df.sort_values(["player_id", "game_date_utc", "game_id"], kind="mergesort").reset_index(drop=True)
    return df


def _team_game_frame(games: pd.DataFrame) -> pd.DataFrame:
    """Vue « équipe-match » du calendrier (buts pour/contre, domicile)."""
    if games is None or games.empty:
        return pd.DataFrame(
            columns=["game_id", "team", "game_date_utc", "opponent", "goals_for", "goals_against", "is_home"]
        )
    g = games.copy()
    g["game_date_utc"] = as_utc(g["game_date_utc"])
    rows = []
    for side in ("home", "away"):
        rows.append(
            pd.DataFrame(
                {
                    "game_id": g["game_id"],
                    "team": g[f"{side}_team"],
                    "game_date_utc": g["game_date_utc"],
                    "opponent": g["away_team" if side == "home" else "home_team"],
                    "goals_for": g[f"{side}_goals"].astype(float),
                    "goals_against": g["away_goals" if side == "home" else "home_goals"].astype(float),
                    "is_home": 1 if side == "home" else 0,
                }
            )
        )
    out = pd.concat(rows, ignore_index=True)
    return out.sort_values(["team", "game_date_utc", "game_id"], kind="mergesort").reset_index(drop=True)


def build_nhl_features(
    logs: pd.DataFrame,
    games: pd.DataFrame | None = None,
    windows: tuple[int, ...] | list[int] = NHL_FEATURE_WINDOWS,
    shift_games: int = 1,
    min_history_games: int = MIN_HISTORY_GAMES,
) -> pd.DataFrame:
    """Construit la table joueur-match de features + targets sans fuite."""
    df = _prepare(logs)
    df["prior_games"] = prior_games_count(df, "player_id")

    rolling_sources = {
        "toi_min": "toi_min",
        "pp_toi_min": "pp_toi_min",
        "shots": "shots",
        "goals": "goals",
        "assists": "assists",
        "primary_assists": "primary_assists",
        "points": "points",
        "shooting_pct": "shooting_pct",
        "faceoff_pct": "faceoff_pct",
        "opp_goalie_sv": "opponent_goalie_sv_pct",
        "opp_goalie_sa": "opponent_goalie_shots_against",
    }
    df = add_rolling_features(
        df, "player_id", rolling_sources, windows, shift_games, min_history_games, prefix="f"
    )

    # Efficacité par 60 minutes (rapport de moyennes glisses antérieures)
    for w in windows:
        w = int(w)
        toi = df[f"f_toi_min_w{w}"]
        df[f"f_points_p60_w{w}"] = df[f"f_points_w{w}"] / toi * 60.0
        df[f"f_goals_p60_w{w}"] = df[f"f_goals_w{w}"] / toi * 60.0
        df[f"f_assists_p60_w{w}"] = df[f"f_assists_w{w}"] / toi * 60.0
        df[f"f_shots_p60_w{w}"] = df[f"f_shots_w{w}"] / toi * 60.0
        # Espérance de points « mécanique » : rythme * temps de glace anticipé
        df[f"f_exp_points_w{w}"] = df[f"f_points_p60_w{w}"] * toi / 60.0
        df[f"f_pp_share_w{w}"] = np.where(
            df[f"f_toi_min_w{w}"] > 0, df[f"f_pp_toi_min_w{w}"] / df[f"f_toi_min_w{w}"], np.nan
        )

    # Contexte temporel : repos / back-to-back (basé sur le match précédent)
    df["_prev_time"] = df.groupby("player_id", sort=False)["game_date_utc"].shift(shift_games)
    rest = (df["game_date_utc"] - df["_prev_time"]).dt.total_seconds() / 3600.0
    df["f_rest_hours"] = rest
    df["f_back_to_back"] = ((rest > 0) & (rest <= 30.0)).astype(float)
    df["f_same_day"] = (rest == 0).astype(float)
    df["f_is_home"] = (df["home_away"] == "home").astype(float)

    # Force defensible & gardien adverse : rolling sur l'adversaire
    if games is not None and not games.empty:
        team_games = _team_game_frame(games)
        team_games = add_rolling_features(
            team_games, "team", {"goals_against": "goals_against"}, windows,
            shift_games, min_history_games, prefix="t",
        )
        # Jointure sur (opponent, game_id) : unique par match, sans duplication
        # même si une équipe joue deux fois le même jour.
        opp_feat = team_games.rename(
            columns={
                "team": "_opp_team",
                **{f"t_goals_against_w{int(w)}": f"f_opp_goals_against_w{int(w)}" for w in windows},
            }
        )[["_opp_team", "game_id"] + [f"f_opp_goals_against_w{int(w)}" for w in windows]]
        df = df.merge(
            opp_feat,
            left_on=["opponent", "game_id"],
            right_on=["_opp_team", "game_id"],
            how="left",
        )
        df.drop(columns=["_opp_team"], inplace=True, errors="ignore")

    # Points des coéquipiers de ligne (même match) : rolling antérieur uniquement
    mates_long = df[["player_id", "game_date_utc", "game_id", "line_mate_ids"]].copy()
    mates_long["mate_id"] = mates_long["line_mate_ids"].fillna("").str.split("|")
    mates_long = mates_long.explode("mate_id")
    mates_long = mates_long[mates_long["mate_id"].astype(str).str.len() > 0]
    for w in windows:
        w = int(w)
        lookup = df[["player_id", "game_date_utc", "game_id", f"f_points_w{w}"]].rename(
            columns={"player_id": "mate_id", f"f_points_w{w}": "_mate_points"}
        )
        merged = mates_long.merge(lookup, on=["mate_id", "game_date_utc", "game_id"], how="left")
        agg = merged.groupby(["player_id", "game_date_utc", "game_id"], sort=False)["_mate_points"].mean()
        df = df.merge(
            agg.rename(f"f_line_mates_points_w{w}").reset_index(),
            on=["player_id", "game_date_utc", "game_id"],
            how="left",
        )

    # Targets (post-match, jamais utilisés comme features)
    df["target_points_1plus"] = (df["points"] >= 1).astype(int)
    df["target_goals_1plus"] = (df["goals"] >= 1).astype(int)
    df["target_assists_1plus"] = (df["assists"] >= 1).astype(int)
    df["target_points"] = df["points"].astype(float)
    df["target_goals"] = df["goals"].astype(float)
    df["target_assists"] = df["assists"].astype(float)
    df["target_shots"] = df["shots"].astype(float)
    df["target_toi_min"] = df["toi_min"]

    df = df.drop(columns=["_prev_time"], errors="ignore")
    return df


def feature_columns(df: pd.DataFrame) -> list[str]:
    """Liste des colonnes de features (préfixe ``f_``), hors targets/contexte brut."""
    return [c for c in df.columns if c.startswith("f_")]


def model_ready_rows(df: pd.DataFrame, windows: tuple[int, ...] | list[int] = NHL_FEATURE_WINDOWS) -> pd.DataFrame:
    """Lignes exploitables : historique minimal atteint sur toutes les fenêtres max."""
    needed = [f"f_points_w{int(max(windows))}"]
    return df.dropna(subset=needed).reset_index(drop=True)


def run_features(
    cfg: dict[str, Any],
    dry_run: bool = False,
    max_games: int | None = None,
) -> dict[str, Any]:
    """Point d'entrée CLI : construit et sauvegarde les features NHL."""
    from src.ingestion import nhl_api

    paths = cfg["paths"]
    out_dir = Path(paths.get("features_dir", "./cache/features"))
    windows = tuple(cfg.get("nhl", {}).get("feature_windows", NHL_FEATURE_WINDOWS))
    if dry_run:
        games_df, logs_df = nhl_api.generate_dry_run_dataset(n_games=max_games or 240)
        if max_games is not None:
            ids = set(games_df["game_id"].head(max_games))
            logs_df = logs_df[logs_df["game_id"].isin(ids)].reset_index(drop=True)
    else:
        raw = Path(paths.get("raw_nhl_dir", "./cache/nhl"))
        games_df = pd.read_parquet(raw / "nhl_games.parquet")
        logs_df = pd.read_parquet(raw / "nhl_skater_game_logs.parquet")

    feats = build_nhl_features(logs_df, games_df, windows=windows)
    ready = model_ready_rows(feats, windows)
    files = save_dataset(feats, out_dir, "nhl_skater_features")
    save_dataset(ready, out_dir, "nhl_skater_features_ready")
    return {
        "sport": "nhl",
        "rows": len(feats),
        "model_ready_rows": len(ready),
        "features": len(feature_columns(feats)),
        "targets": TARGET_COLUMNS,
        "files": [str(p) for p in files],
    }


__all__ = [
    "NHL_FEATURE_WINDOWS",
    "MIN_HISTORY_GAMES",
    "TARGET_COLUMNS",
    "BASE_COLUMNS",
    "SKATER_LOG_COLUMNS",
    "build_nhl_features",
    "feature_columns",
    "model_ready_rows",
    "run_features",
]
