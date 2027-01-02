"""Tests anti-fuite temporelle et métriques hors-échantillon."""

import numpy as np
import pandas as pd
import pytest

from src.backtest.walk_forward import (
    compute_metrics,
    equity_and_drawdown,
    expected_calibration_error,
    time_series_splits,
)


def _frame(n: int = 200) -> pd.DataFrame:
    dates = pd.date_range("2024-01-01", periods=n, freq="D", tz="UTC")
    return pd.DataFrame({"game_date_utc": dates, "y": np.arange(n)})


def test_splits_are_strictly_chronological():
    df = _frame()
    splits = time_series_splits(df, n_windows=4, purge_games=2, embargo_days=1)
    assert len(splits) == 4
    prev_test_end = -1
    for train_idx, test_idx in splits:
        train = df.loc[train_idx]
        test = df.loc[test_idx]
        assert train["game_date_utc"].max() < test["game_date_utc"].min()
        assert train["game_date_utc"].max() + pd.Timedelta(days=1) <= test["game_date_utc"].min()
        assert test.index.min() > prev_test_end
        prev_test_end = test.index.max()


def test_purge_excludes_last_games_before_test():
    df = _frame(100)
    splits = time_series_splits(df, initial_train_ratio=0.5, n_windows=3, purge_games=5, embargo_days=0)
    for train_idx, test_idx in splits:
        gap = test_idx.min() - train_idx.max()
        assert gap >= 5


def test_no_purge_no_embargo_touching_boundaries():
    df = _frame(100)
    splits = time_series_splits(df, initial_train_ratio=0.5, n_windows=2, purge_games=0, embargo_days=0)
    assert len(splits) == 2
    for train_idx, test_idx in splits:
        assert train_idx.max() + 1 == test_idx.min()


def test_unsorted_input_is_sorted_before_splitting():
    df = _frame(120).sample(frac=1, random_state=0)
    splits = time_series_splits(df, n_windows=3)
    for train_idx, test_idx in splits:
        assert df.loc[train_idx, "game_date_utc"].max() < df.loc[test_idx, "game_date_utc"].min()


def test_invalid_params_raise():
    df = _frame(50)
    with pytest.raises(ValueError):
        time_series_splits(df, initial_train_ratio=1.2)
    with pytest.raises(ValueError):
        time_series_splits(pd.DataFrame({"other": [1, 2]}))
    bad = df.copy()
    bad.loc[0, "game_date_utc"] = None
    with pytest.raises(ValueError):
        time_series_splits(bad)


def test_metrics_and_drawdown():
    y = np.array([1, 0, 1, 0, 1, 0], dtype=float)
    p = np.array([0.9, 0.1, 0.8, 0.2, 0.6, 0.4], dtype=float)
    m = compute_metrics(y, p, stakes=np.ones(6) * 10, net_returns=np.array([0.1, -0.1, 0.05, -0.2, 0.02, 0.01]))
    assert m["brier_score"] == pytest.approx(0.07)
    assert 0 <= m["log_loss"] < 0.5
    assert 0 <= m["ece"] <= 1
    assert m["max_drawdown"] > 0
    equity, mdd = equity_and_drawdown(np.array([-0.2, 0.1]))
    assert equity[0] == 1.0
    assert mdd == pytest.approx(0.2)
    assert expected_calibration_error(y, y) == pytest.approx(0.0)
