"""Features football strictement antérieures au match.

 pipelines : forme rolling (3/5/10), xG si disponible, repos, confrontations
 directes (H2H) et contexte domicile/extérieur. Aucune stat du match courant
 n'entre dans les features.

Targets : target_home_win, target_draw, target_away_win, target_btts_yes,
target_over_2_5.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from src.features.common import add_rolling_features, as_utc
from src.ingestion.football_data import FOOTBALL_MATCH_COLUMNS, save_dataset

FOOTBALL_FEATURE_WINDOWS = (3, 5, 10)
MIN_HISTORY_GAMES = 3

TARGET_COLUMNS = [
    "target_home_win",
    "target_draw",
    "target_away_win",
    "target_btts_yes",
    "target_over_2_5",
]


def _prepare(matches: pd.DataFrame) -> pd.DataFrame:
    df = matches.copy()
    required = ["game_id", "game_date_utc", "home_team", "away_team", "home_goals", "away_goals"]
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise ValueError(f"Colonnes manquantes dans les matchs : {missing}")
    df["game_date_utc"] = as_utc(df["game_date_utc"])
    for col in ("home_goals", "away_goals"):
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df["total_goals"] = df["home_goals"].fillna(0) + df["away_goals"].fillna(0)
    df["btts"] = ((df["home_goals"] > 0) & (df["away_goals"] > 0)).astype(int)
    df["over_2_5"] = (df["total_goals"] > 2.5).astype(int)
    df["home_win"] = (df["home_goals"] > df["away_goals"]).astype(int)
    df["draw"] = (df["home_goals"] == df["away_goals"]).astype(int)
    df["away_win"] = (df["away_goals"] > df["home_goals"]).astype(int)
    for col in ("xg_home", "xg_away"):
        if col not in df.columns:
            df[col] = np.nan
        df[col] = pd.to_numeric(df[col], errors="coerce")
    return df.sort_values(["game_date_utc", "game_id"], kind="mergesort").reset_index(drop=True)


def _team_game_frame(matches: pd.DataFrame) -> pd.DataFrame:
    """Vue « équipe-match » : une ligne par équipe et par match."""
    rows = []
    for side in ("home", "away"):
        opp_goals = "away_goals" if side == "home" else "home_goals"
        goals = "home_goals" if side == "home" else "away_goals"
        xg = "xg_home" if side == "home" else "xg_away"
        opp_xg = "xg_away" if side == "home" else "xg_home"
        rows.append(
            pd.DataFrame(
                {
                    "game_id": matches["game_id"],
                    "game_date_utc": matches["game_date_utc"],
                    "team": matches[f"{side}_team"],
                    "opponent": matches["away_team" if side == "home" else "home_team"],
                    "is_home": 1 if side == "home" else 0,
                    "goals_for": matches[goals],
                    "goals_against": matches[opp_goals],
                    "xg_for": matches[xg],
                    "xg_against": matches[opp_xg],
                    "points": np.where(
                        matches[goals] > matches[opp_goals], 3,
                        np.where(matches[goals] == matches[opp_goals], 1, 0),
                    ),
                    "win": (matches[goals] > matches[opp_goals]).astype(int),
                    "draw": (matches[goals] == matches[opp_goals]).astype(int),
                    "btts": matches["btts"],
                    "over_2_5": matches["over_2_5"],
                }
            )
        )
    out = pd.concat(rows, ignore_index=True)
    return out.sort_values(["team", "game_date_utc", "game_id"], kind="mergesort").reset_index(drop=True)


def build_team_game_features(
    matches: pd.DataFrame,
    windows: tuple[int, ...] | list[int] = FOOTBALL_FEATURE_WINDOWS,
    shift_games: int = 1,
    min_history_games: int = MIN_HISTORY_GAMES,
) -> pd.DataFrame:
    """Vue « équipe-match » : features de forme strictement antérieures par équipe.

    Une ligne = (équipe, match) avec forme rolling (buts, points, xG, BTTS…),
    repos depuis le match précédent. Timeline complète par équipe → utilisable
    par le test anti-fuite.
    """
    df = _prepare(matches)
    team_games = _team_game_frame(df)

    sources = {
        "goals_for": "goals_for",
        "goals_against": "goals_against",
        "points": "points",
        "win": "win",
        "draw": "draw",
        "btts": "btts",
        "over_2_5": "over_2_5",
        "xg_for": "xg_for",
        "xg_against": "xg_against",
    }
    team_games = add_rolling_features(
        team_games, "team", sources, windows, shift_games, min_history_games, prefix="f"
    )
    # Repos (basé sur le match précédent de l'équipe, strictement antérieur)
    team_games["_prev_time"] = team_games.groupby("team", sort=False)["game_date_utc"].shift(shift_games)
    team_games["f_rest_days"] = (
        (team_games["game_date_utc"] - team_games["_prev_time"]).dt.total_seconds() / 86400.0
    )
    return team_games.drop(columns=["_prev_time"])


def build_football_features(
    matches: pd.DataFrame,
    windows: tuple[int, ...] | list[int] = FOOTBALL_FEATURE_WINDOWS,
    shift_games: int = 1,
    min_history_games: int = MIN_HISTORY_GAMES,
) -> pd.DataFrame:
    """Construit la table match de features + targets sans fuite."""
    df = _prepare(matches)
    team_games = build_team_game_features(
        matches, windows=windows, shift_games=shift_games, min_history_games=min_history_games
    )

    feat_cols = [c for c in team_games.columns if c.startswith("f_")]
    home = team_games[team_games["is_home"] == 1].copy()
    away = team_games[team_games["is_home"] == 0].copy()
    home = home.rename(columns={c: f"h_{c}" for c in feat_cols})
    away = away.rename(columns={c: f"a_{c}" for c in feat_cols})
    key = ["game_id", "game_date_utc"]
    out = df.merge(home[key + [f"h_{c}" for c in feat_cols]], on=key, how="left")
    out = out.merge(away[key + [f"a_{c}" for c in feat_cols]], on=key, how="left")
    out["h_is_home"] = 1.0
    out["a_is_home"] = 0.0

    # Confrontations directes (H2H) strictement antérieures
    h2h_rows = []
    for pair, grp in df.assign(
        _pair=[tuple(sorted((h, a))) for h, a in zip(df["home_team"], df["away_team"])]
    ).groupby("_pair", sort=False):
        grp = grp.sort_values(["game_date_utc", "game_id"], kind="mergesort")
        prior_home_win = grp["home_win"].shift(shift_games).expanding(min_periods=min_history_games).mean()
        prior_count = grp["home_win"].shift(shift_games).expanding(min_periods=min_history_games).count()
        # expanding().count() renvoie 1..min-1 même avec min_periods : on masque
        # pour rester cohérent avec le gating des autres features.
        prior_count = prior_count.mask(prior_count < min_history_games)
        h2h_rows.append(
            pd.DataFrame(
                {
                    "game_id": grp["game_id"],
                    "f_h2h_prior_matches": prior_count,
                    "f_h2h_home_win_rate": prior_home_win,
                }
            )
        )
    if h2h_rows:
        h2h = pd.concat(h2h_rows, ignore_index=True)
        out = out.merge(h2h, on="game_id", how="left")

    # Targets (post-match)
    out["target_home_win"] = out["home_win"].astype(int)
    out["target_draw"] = out["draw"].astype(int)
    out["target_away_win"] = out["away_win"].astype(int)
    out["target_btts_yes"] = out["btts"].astype(int)
    out["target_over_2_5"] = out["over_2_5"].astype(int)
    return out


def feature_columns(df: pd.DataFrame) -> list[str]:
    """Colonnes de features (préfixe ``h_`` / ``a_`` / ``f_h2h_``)."""
    return [c for c in df.columns if c.startswith(("h_f_", "a_f_", "f_h2h_"))]


def model_ready_rows(df: pd.DataFrame, windows: tuple[int, ...] | list[int] = FOOTBALL_FEATURE_WINDOWS) -> pd.DataFrame:
    needed = [f"h_f_points_w{int(max(windows))}", f"a_f_points_w{int(max(windows))}"]
    return df.dropna(subset=needed).reset_index(drop=True)


def run_features(
    cfg: dict[str, Any],
    dry_run: bool = False,
) -> dict[str, Any]:
    """Point d'entrée CLI : construit et sauvegarde les features football."""
    from src.ingestion import football_data

    paths = cfg["paths"]
    out_dir = Path(paths.get("features_dir", "./cache/features"))
    windows = tuple(cfg.get("football", {}).get("feature_windows", FOOTBALL_FEATURE_WINDOWS))
    if dry_run:
        matches = football_data.generate_dry_run_dataset()
    else:
        raw = Path(paths.get("raw_football_dir", "./cache/football"))
        matches = pd.read_parquet(raw / "football_matches.parquet")

    feats = build_football_features(matches, windows=windows)
    ready = model_ready_rows(feats, windows)
    files = save_dataset(feats, out_dir, "football_features")
    save_dataset(ready, out_dir, "football_features_ready")
    return {
        "sport": "football",
        "rows": len(feats),
        "model_ready_rows": len(ready),
        "features": len(feature_columns(feats)),
        "targets": TARGET_COLUMNS,
        "files": [str(p) for p in files],
    }


__all__ = [
    "FOOTBALL_FEATURE_WINDOWS",
    "MIN_HISTORY_GAMES",
    "TARGET_COLUMNS",
    "FOOTBALL_MATCH_COLUMNS",
    "build_football_features",
    "build_team_game_features",
    "feature_columns",
    "model_ready_rows",
    "run_features",
]
