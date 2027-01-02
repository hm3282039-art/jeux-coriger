"""Tests des features football : anti-fuite, forme rolling, H2H, xG."""

import numpy as np
import pandas as pd
import pytest

from src.features.football_features import (
    FOOTBALL_FEATURE_WINDOWS,
    TARGET_COLUMNS,
    build_football_features,
    feature_columns,
    model_ready_rows,
)
from src.ingestion.football_data import generate_dry_run_dataset


def _team_matches(matches: pd.DataFrame, team: str) -> pd.DataFrame:
    sub = matches[(matches["home_team"] == team) | (matches["away_team"] == team)].copy()
    sub = sub.sort_values(["game_date_utc", "game_id"], kind="mergesort").reset_index(drop=True)
    sub["points"] = np.where(
        ((sub["home_team"] == team) & (sub["home_goals"] > sub["away_goals"]))
        | ((sub["away_team"] == team) & (sub["away_goals"] > sub["home_goals"])),
        3,
        np.where(sub["home_goals"] == sub["away_goals"], 1, 0),
    )
    return sub


def test_football_windows_and_targets():
    assert FOOTBALL_FEATURE_WINDOWS == (3, 5, 10)
    assert set(TARGET_COLUMNS) >= {"target_home_win", "target_draw", "target_away_win", "target_btts_yes", "target_over_2_5"}


def test_football_form_features_are_strictly_prior():
    matches = generate_dry_run_dataset(n_matches=200, seed=7)
    feats = build_football_features(matches)
    team = "Arsenal"
    seq = _team_matches(matches, team)
    rows = feats[(feats["home_team"] == team) | (feats["away_team"] == team)].sort_values(
        ["game_date_utc", "game_id"], kind="mergesort"
    ).reset_index(drop=True)
    assert len(rows) == len(seq)
    for k in range(len(seq)):
        if k < 3:
            assert pd.isna(rows.loc[k, "h_f_points_w3"] if rows.loc[k, "home_team"] == team else rows.loc[k, "a_f_points_w3"])
            continue
        expected = seq["points"].iloc[k - 3:k].mean()
        col = "h_f_points_w3" if rows.loc[k, "home_team"] == team else "a_f_points_w3"
        assert rows.loc[k, col] == pytest.approx(expected), (team, k)


def test_football_xg_features_prior():
    matches = generate_dry_run_dataset(n_matches=200, seed=11)
    feats = build_football_features(matches)
    team = "Chelsea"
    seq = _team_matches(matches, team)
    seq["xg_for"] = np.where(
        seq["home_team"] == team, seq["xg_home"], seq["xg_away"]
    )
    rows = feats[(feats["home_team"] == team) | (feats["away_team"] == team)].sort_values(
        ["game_date_utc", "game_id"], kind="mergesort"
    ).reset_index(drop=True)
    for k in range(3, len(seq)):
        expected = seq["xg_for"].iloc[k - 3:k].mean()
        col = "h_f_xg_for_w3" if rows.loc[k, "home_team"] == team else "a_f_xg_for_w3"
        assert rows.loc[k, col] == pytest.approx(expected)


def test_football_h2h_is_prior_only():
    matches = generate_dry_run_dataset(n_matches=300, seed=3)
    feats = build_football_features(matches)
    assert "f_h2h_prior_matches" in feats.columns
    assert feats["f_h2h_prior_matches"].dropna().ge(3).all()
    assert feats["f_h2h_prior_matches"].max() < len(matches)
    assert feats.loc[feats["f_h2h_prior_matches"].notna(), "f_h2h_home_win_rate"].between(0, 1).all()


def test_football_targets_not_in_features():
    feats = build_football_features(generate_dry_run_dataset(n_matches=120, seed=5))
    feats_cols = feature_columns(feats)
    assert feats_cols
    assert not (set(feats_cols) & set(TARGET_COLUMNS))
    assert feats["target_home_win"].isin([0, 1]).all()
    assert feats["target_over_2_5"].isin([0, 1]).all()


def test_football_model_ready_requires_history():
    feats = build_football_features(generate_dry_run_dataset(n_matches=120, seed=5))
    ready = model_ready_rows(feats)
    assert 0 < len(ready) < len(feats)
    assert ready["h_f_points_w10"].notna().all()
    assert ready["a_f_points_w10"].notna().all()


def test_football_rest_days_prior():
    feats = build_football_features(generate_dry_run_dataset(n_matches=200, seed=13))
    assert "h_f_rest_days" in feats.columns
    assert "a_f_rest_days" in feats.columns
    assert feats["h_f_rest_days"].dropna().ge(0).all()
