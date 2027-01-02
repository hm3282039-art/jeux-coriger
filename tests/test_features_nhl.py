"""Tests des features NHL : anti-fuite stricte et lecture des cibles."""

import numpy as np
import pandas as pd
import pytest

from src.features.common import check_features_are_prior_only
from src.features.nhl_skaters import (
    NHL_FEATURE_WINDOWS,
    TARGET_COLUMNS,
    build_nhl_features,
    feature_columns,
    model_ready_rows,
)
from src.ingestion.nhl_api import generate_dry_run_dataset


def _synthetic_logs(n_players: int = 3, n_games: int = 8) -> pd.DataFrame:
    """Un joueur = une ligne par match, points = indice du match (déterministe)."""
    rows = []
    start = pd.Timestamp("2024-10-01", tz="UTC")
    for p in range(n_players):
        for g in range(n_games):
            rows.append(
                {
                    "game_id": 1000 + g,
                    "game_date_utc": start + pd.Timedelta(days=g),
                    "season": "20242025",
                    "player_id": f"P{p}",
                    "player_name": f"Player {p}",
                    "team": "BOS",
                    "opponent": "TOR",
                    "home_away": "home" if g % 2 == 0 else "away",
                    "toi_seconds": 1200.0,
                    "pp_toi_seconds": 180.0,
                    "shots": 3,
                    "shots_on_goal": 3,
                    "goals": int(g == 2),
                    "assists": int(g == 3),
                    "primary_assists": int(g == 3),
                    "points": g,  # signal déterministe : indice du match
                    "faceoffs_won": 5,
                    "faceoffs_lost": 5,
                    "opponent_goalie_id": "G1",
                    "opponent_goalie_sv_pct": 0.91,
                    "opponent_goalie_shots_against": 30.0,
                    "line_mate_ids": "",
                }
            )
    return pd.DataFrame(rows)


def test_nhl_feature_windows_match_config():
    assert NHL_FEATURE_WINDOWS == (3, 5, 10, 20)
    assert set(TARGET_COLUMNS) >= {
        "target_points_1plus", "target_goals_1plus", "target_assists_1plus"
    }


def test_nhl_rolling_features_are_strictly_prior():
    df = build_nhl_features(_synthetic_logs(), windows=(3, 5), min_history_games=3)
    spec = {
        "f_points_w3": ("points", 3, 1),
        "f_toi_min_w5": ("toi_min", 5, 1),
        "f_shots_w3": ("shots", 3, 1),
    }
    check_features_are_prior_only(df, "player_id", "game_date_utc", spec)


def test_nhl_rolling_values_match_manual_prior_mean():
    df = build_nhl_features(_synthetic_logs(), windows=(3,), min_history_games=3)
    for p, grp in df.groupby("player_id"):
        grp = grp.sort_values("game_date_utc").reset_index(drop=True)
        # points = indice de match -> moyenne des 3 matchs strictement antérieurs
        for i in range(len(grp)):
            if i < 3:
                assert pd.isna(grp.loc[i, "f_points_w3"]), (p, i)
            else:
                expected = np.mean([i - 3, i - 2, i - 1])
                assert grp.loc[i, "f_points_w3"] == pytest.approx(expected)


def test_nhl_min_history_gates_features():
    df = build_nhl_features(_synthetic_logs(), windows=(3,), min_history_games=3)
    first_games = df.groupby("player_id").head(3)
    assert first_games["f_points_w3"].isna().all()
    assert df.groupby("player_id").tail(5)["f_points_w3"].notna().all()


def test_nhl_targets_not_in_features():
    df = build_nhl_features(_synthetic_logs(), windows=(3,))
    feats = feature_columns(df)
    assert feats
    assert not (set(feats) & set(TARGET_COLUMNS))
    assert "f_points_w3" in feats


def test_nhl_back_to_back_uses_previous_game_only():
    df = build_nhl_features(_synthetic_logs(), windows=(3,))
    grp = df[df["player_id"] == "P0"].sort_values("game_date_utc").reset_index(drop=True)
    # matchs quotidiens -> repos de 24 h : en NHL, jours consécutifs = back-to-back.
    # La feature doit donc valoir 1 dès le 2e match, 0 sur le 1er (pas d'antérieur).
    assert grp.loc[1:, "f_rest_hours"].dropna().eq(24.0).all()
    assert grp.loc[0, "f_back_to_back"] == 0.0
    assert grp.loc[1:, "f_back_to_back"].eq(1.0).all()
    assert grp["f_same_day"].sum() == 0.0


def test_nhl_dry_run_builds_and_model_ready(tmp_path):
    games, logs = generate_dry_run_dataset(n_games=40)
    feats = build_nhl_features(logs, games)
    assert len(feats) == len(logs)
    assert feats["target_points_1plus"].isin([0, 1]).all()
    ready = model_ready_rows(feats)
    assert len(ready) < len(feats)
    assert ready["f_points_w20"].notna().all()
    assert feats["f_is_home"].isin([0.0, 1.0]).all()


def test_nhl_leakage_guard_raises_on_future_dependence():
    """Si une feature dépend du match courant, le garde-fou doit déclencher."""
    df = build_nhl_features(_synthetic_logs(), windows=(3,), min_history_games=3)
    df["f_points_w3"] = df["points"]  # fuite volontaire
    with pytest.raises(AssertionError):
        check_features_are_prior_only(df, "player_id", "game_date_utc", {"f_points_w3": ("points", 3, 1)})
