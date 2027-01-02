"""Tests des schémas de données et de la règle d'or d'appariement Betclic."""

import pandas as pd
import pytest

from src.ingestion.betclic_scraper import (
    MARKET_COLUMNS,
    apply_matching,
    import_manual_file,
    match_entity,
    normalize_market_records,
    normalize_name,
)
from src.ingestion.nhl_api import SKATER_LOG_COLUMNS, generate_dry_run_dataset


def test_market_schema_exact():
    assert MARKET_COLUMNS == [
        "event_id", "sport", "league", "start_time_utc", "market_type",
        "selection", "player_name", "line", "odds_decimal", "scraped_at_utc",
    ]


def test_normalize_market_records_validates_odds_and_dates():
    base = {
        "event_id": "E1", "sport": "nhl", "league": "NHL",
        "start_time_utc": "2026-01-02T19:00:00Z", "market_type": "player_points",
        "selection": "Over 0.5", "player_name": "Connor McDavid", "line": "0.5",
        "odds_decimal": 1.75, "scraped_at_utc": "2026-01-02T12:00:00Z",
    }
    df = normalize_market_records([base])
    assert list(df.columns) == MARKET_COLUMNS
    assert df["odds_decimal"].iloc[0] == 1.75
    assert str(df["start_time_utc"].iloc[0].tz) == "UTC"
    with pytest.raises(ValueError):
        normalize_market_records([{**base, "odds_decimal": 1.0}])
    # Date absente ou invalide : tolérée en NaT (jamais inventée) — le marché
    # reste ingesté mais predict la borne à l'heure de scrape.
    df_nat = normalize_market_records([{**base, "start_time_utc": "pas-une-date"}])
    assert pd.isna(df_nat["start_time_utc"].iloc[0])
    with pytest.raises(ValueError):
        normalize_market_records([{"event_id": "E1"}])


def test_name_normalization_and_fuzzy_matching():
    assert normalize_name("  Connor McDavid! ") == "connor mcdavid"
    assert normalize_name("Équipe de Paris") == "equipe de paris"
    assert match_entity("Connor McDavid", ["Connor McDavid", "Auston Matthews"], 0.90) == ("Connor McDavid", 1.0)
    name, score = match_entity("Connor McDavid", ["Connor McDavid", "Auston Matthews"], 0.50)
    assert name == "Connor McDavid" and score > 0.9
    # Sous le seuil -> None (règle d'or : on exclut, on ne devine pas)
    assert match_entity("ZZZ Unknown Player", ["Connor McDavid"], 0.90)[0] is None
    assert match_entity("", ["Connor McDavid"], 0.0)[0] is None


def test_unmatched_are_flagged():
    df = pd.DataFrame(
        [
            {"sport": "nhl", "player_name": "Connor McDavid", "selection": "Over 0.5"},
            {"sport": "nhl", "player_name": "ZZZ Unknown", "selection": "Over 0.5"},
        ]
    )
    out = apply_matching(df, reference_names=["Connor McDavid"], min_confidence=0.90)
    assert list(out["match_status"]) == ["MATCHED", "UNMATCHED"]
    assert out.loc[0, "match_confidence"] == 1.0


def test_manual_import_json_and_csv(tmp_path):
    rec = {
        "event_id": "E1", "sport": "football", "league": "Ligue 1",
        "start_time_utc": "2026-01-02T20:00:00Z", "market_type": "1x2",
        "selection": "Home", "player_name": "", "line": "",
        "odds_decimal": "2.10", "scraped_at_utc": "2026-01-02T12:00:00Z",
    }
    jp = tmp_path / "m.json"
    jp.write_text('[{"event_id": "E1", "markets": []}]', encoding="utf-8")
    import json
    jp.write_text(json.dumps([rec]), encoding="utf-8")
    assert import_manual_file(jp)[0]["event_id"] == "E1"
    cp = tmp_path / "m.csv"
    pd.DataFrame([rec]).to_csv(cp, index=False)
    assert import_manual_file(cp)[0]["odds_decimal"] == "2.10"


def test_nhl_dry_run_schema_and_determinism():
    g1, l1 = generate_dry_run_dataset(n_games=12)
    g2, l2 = generate_dry_run_dataset(n_games=12)
    assert list(l1.columns) == SKATER_LOG_COLUMNS
    assert len(g1) == 12
    assert not l1.empty
    pd.testing.assert_frame_equal(l1, l2)
    assert l1["game_date_utc"].is_monotonic_increasing
