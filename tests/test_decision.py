"""Tests EV, overround, Kelly fractionné et exclusion des paris non appariés."""

import pandas as pd
import pytest

from src.models.predict_value import (
    expected_value,
    implied_probability,
    kelly_stake_fraction,
    remove_overround,
    select_value_bets,
)


def test_implied_probability_and_ev():
    assert implied_probability(2.0) == pytest.approx(0.5)
    assert expected_value(0.55, 2.0) == pytest.approx(0.10)
    assert expected_value(0.45, 2.0) == pytest.approx(-0.10)
    with pytest.raises(ValueError):
        implied_probability(1.0)
    with pytest.raises(ValueError):
        expected_value(1.2, 2.0)


def test_overround_removal_totals_one():
    odds = [1.90, 3.20, 4.10]
    raw = remove_overround(odds, method="raw")
    assert sum(raw) > 1.0
    for method in ("proportional", "shin"):
        p = remove_overround(odds, method=method)
        assert sum(p) == pytest.approx(1.0, abs=1e-6)
        assert all(x > 0 for x in p)
    dic = remove_overround({"H": 1.90, "D": 3.20, "A": 4.10}, method="shin")
    assert sum(dic.values()) == pytest.approx(1.0, abs=1e-6)
    assert set(dic) == {"H", "D", "A"}


def test_shin_reduces_longshot_relative_to_proportional():
    odds = [1.40, 3.30, 9.00]
    prop = remove_overround(odds, method="proportional")
    shin = remove_overround(odds, method="shin")
    assert shin[0] >= prop[0] - 1e-6
    assert shin[2] <= prop[2] + 1e-6


def test_kelly_fractional_and_capped():
    # p=0.55, o=2.0 -> full Kelly = 0.10 ; 0.1x -> 0.01
    assert kelly_stake_fraction(0.55, 2.0, 0.10, 0.02) == pytest.approx(0.01)
    assert kelly_stake_fraction(0.80, 5.0, 0.25, 0.02) == pytest.approx(0.02)
    assert kelly_stake_fraction(0.40, 2.0) == 0.0


def test_value_selection_excludes_unmatched():
    df = pd.DataFrame(
        {
            "selection": ["A", "B", "C", "D"],
            "p_calibrated": [0.60, 0.60, 0.50, 0.40],
            "odds_decimal": [2.0, 2.0, 2.0, 2.0],
            "match_status": ["MATCHED", "UNMATCHED", "MATCHED", "MATCHED"],
        }
    )
    sel = select_value_bets(df, min_ev=0.05, min_probability=0.10)
    assert list(sel["selection"]) == ["A"]
    assert sel.iloc[0]["ev"] == pytest.approx(0.20)
    # full Kelly = 0.20 ; 0.1x = 0.02 = plafond -> 2 % de 1000 = 20
    assert sel.iloc[0]["stake"] == pytest.approx(20.0)
