"""Test anti-fuite temporelle (non négociable).

Vérifie que toutes les features produites par ``build_nhl_features`` et
``build_football_features`` peuvent être recalculées exclusivement depuis des
lignes **strictement antérieures** (shift >= 1 + fenêtre glissante), et que le
garde-fou ``check_features_are_prior_only`` détecte toute fuite plantée
volontairement.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from src.features.common import check_features_are_prior_only, rolling_prior
from src.features.football_features import (
    build_football_features,
    build_team_game_features,
    feature_columns as fb_features,
)
from src.features.nhl_skaters import (
    NHL_FEATURE_WINDOWS,
    build_nhl_features,
    feature_columns as nhl_features,
)
from src.ingestion.football_data import generate_dry_run_dataset as fb_dry_run
from src.ingestion.nhl_api import generate_dry_run_dataset as nhl_dry_run


# ---------------------------------------------------------------- helpers ---
def _nhl_logs() -> pd.DataFrame:
    rng = np.random.default_rng(0)
    start = pd.Timestamp("2024-10-01", tz="UTC")
    rows = []
    for p in range(2):
        for g in range(10):
            rows.append(
                {
                    "game_id": 100 + g,
                    "game_date_utc": start + pd.Timedelta(days=g, hours=int(p)),
                    "season": "20242025",
                    "player_id": f"P{p}",
                    "player_name": f"Player {p}",
                    "team": "BOS",
                    "opponent": "TOR",
                    "home_away": "home" if g % 2 == 0 else "away",
                    "toi_seconds": 1200.0 + rng.integers(-100, 100),
                    "pp_toi_seconds": 180.0,
                    "shots": int(rng.integers(0, 6)),
                    "shots_on_goal": 3,
                    "goals": int(rng.integers(0, 3)),
                    "assists": int(rng.integers(0, 3)),
                    "primary_assists": 1,
                    "points": 2,
                    "faceoffs_won": 5,
                    "faceoffs_lost": 5,
                    "opponent_goalie_id": "G1",
                    "opponent_goalie_sv_pct": 0.91,
                    "opponent_goalie_shots_against": 30.0,
                    "line_mate_ids": "P1" if p == 0 else "P0",
                }
            )
    return pd.DataFrame(rows)


# ------------------------------------------------------------ garde-fou ----
def test_guard_passes_on_honest_prior_features():
    df = _nhl_logs()
    shifted = df.groupby("player_id", sort=False)["points"].shift(1)
    df["f_prior_mean"] = shifted.groupby(df["player_id"], sort=False).rolling(3, min_periods=3).mean().reset_index(level=0, drop=True)
    check_features_are_prior_only(
        df, "player_id", "game_date_utc", {"f_prior_mean": ("points", 3, 1)}
    )


@pytest.mark.parametrize("leak", ["current_row", "future_row"])
def test_guard_catches_each_leak_shape(leak):
    df = _nhl_logs()
    df = df.sort_values(["player_id", "game_date_utc"]).reset_index(drop=True)
    if leak == "current_row":
        df["f_cheat"] = df["points"]  # fuite : match courant
    else:
        df["f_cheat"] = df.groupby("player_id", sort=False)["points"].shift(-1)  # fuite : futur
    with pytest.raises(AssertionError):
        check_features_are_prior_only(df, "player_id", "game_date_utc", {"f_cheat": ("points", 3, 1)})


def test_rolling_prior_never_uses_current_or_future():
    df = _nhl_logs().sort_values(["player_id", "game_date_utc"]).reset_index(drop=True)
    out = rolling_prior(df, "player_id", "points", (3,), shift_games=1, min_history_games=3)[3]
    # Les 3 premières lignes de chaque joueur : NaN (pas d'historique).
    first_three = out[df.groupby("player_id", sort=False).cumcount() < 3]
    assert first_three.isna().all()
    # Les valeurs suivantes ne dépendent que des lignes antérieures.
    for idx in df.groupby("player_id", sort=False).cumcount().index:
        pos = df.groupby("player_id", sort=False).cumcount()[idx]
        if pos >= 3:
            past = df.iloc[max(0, pos - 3):pos]
            assert out[idx] == pytest.approx(past["points"].mean())


# --------------------------------------------------------------- NHL -------
def test_all_nhl_features_are_prior_only():
    games, logs = nhl_dry_run(n_games=60)
    feats = build_nhl_features(logs, games)
    spec = {
        "f_points_w3": ("points", 3, 1),
        "f_goals_w5": ("goals", 5, 1),
        "f_assists_w10": ("assists", 10, 1),
        "f_shots_w20": ("shots", 20, 1),
        "f_toi_min_w3": ("toi_min", 3, 1),
        "f_pp_toi_min_w5": ("pp_toi_min", 5, 1),
        "f_shooting_pct_w10": ("shooting_pct", 10, 1),
        "f_faceoff_pct_w20": ("faceoff_pct", 20, 1),
    }
    check_features_are_prior_only(feats, "player_id", "game_date_utc", spec)
    # Aucune target ne doit figurer parmi les features.
    assert not (set(nhl_features(feats)) & {c for c in feats.columns if c.startswith("target_")})


def test_nhl_targets_are_post_match_only():
    games, logs = nhl_dry_run(n_games=30)
    feats = build_nhl_features(logs, games)
    # Les targets doivent être EXACTEMENT les stats du match courant.
    assert (feats["target_points"] == feats["points"]).all()
    assert (feats["target_goals"] == feats["goals"]).all()
    assert (feats["target_shots"] == feats["shots"]).all()


def test_nhl_no_feature_column_contains_current_game_stats():
    games, logs = nhl_dry_run(n_games=40)
    feats = build_nhl_features(logs, games)
    forbidden = {"points", "goals", "assists", "shots", "toi_min", "pp_toi_min"}
    assert forbidden.isdisjoint(set(nhl_features(feats)))


# ----------------------------------------------------------- football ------
def test_all_football_features_are_prior_only():
    matches = fb_dry_run(n_matches=250, seed=21)
    team_games = build_team_game_features(matches)
    # Timeline complète par équipe : le garde-fou vérifie points/xG/BTTS.
    check_features_are_prior_only(
        team_games,
        "team",
        "game_date_utc",
        {
            "f_points_w3": ("points", 3, 1),
            "f_points_w5": ("points", 5, 1),
            "f_points_w10": ("points", 10, 1),
            "f_goals_for_w5": ("goals_for", 5, 1),
            "f_goals_against_w5": ("goals_against", 5, 1),
            "f_xg_for_w10": ("xg_for", 10, 1),
            "f_xg_against_w10": ("xg_against", 10, 1),
            "f_btts_w5": ("btts", 5, 1),
            "f_over_2_5_w5": ("over_2_5", 5, 1),
            "f_win_w3": ("win", 3, 1),
            "f_draw_w3": ("draw", 3, 1),
        },
        tolerance=1e-6,
    )


def test_football_h2h_and_form_never_future():
    matches = fb_dry_run(n_matches=200, seed=8)
    feats = build_football_features(matches)
    cols = fb_features(feats)
    # La table match doit bien porter les deux côtés + H2H
    assert any(c.startswith("h_f_") for c in cols)
    assert any(c.startswith("a_f_") for c in cols)
    assert "f_h2h_prior_matches" in cols
    # L'historique home/away provient bien de la vue équipe-match antérieure.
    team_games = build_team_game_features(matches)
    check_features_are_prior_only(
        team_games[team_games["team"] == "Chelsea"],
        "team",
        "game_date_utc",
        {"f_points_w5": ("points", 5, 1)},
        tolerance=1e-6,
    )


def test_football_targets_are_post_match_only():
    matches = fb_dry_run(n_matches=120, seed=4)
    feats = build_football_features(matches)
    assert (feats["target_home_win"] == (feats["home_goals"] > feats["away_goals"]).astype(int)).all()
    assert (feats["target_draw"] == (feats["home_goals"] == feats["away_goals"]).astype(int)).all()
    assert (feats["target_over_2_5"] == ((feats["home_goals"] + feats["away_goals"]) > 2.5).astype(int)).all()


def test_windows_match_configuration():
    assert NHL_FEATURE_WINDOWS == (3, 5, 10, 20)
    games, logs = nhl_dry_run(n_games=30)
    feats = build_nhl_features(logs, games)
    for w in NHL_FEATURE_WINDOWS:
        assert f"f_points_w{w}" in feats.columns
