"""Tests des parsers NHL live : schéma api-web 2023+, secours statsapi, dédoublonnage.

Les fixtures reproduisent les structures réelles des API (sans réseau).
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from src.ingestion.nhl_api import (
    parse_boxscore_to_skater_logs,
    parse_statsapi_boxscore,
)


META = {
    "game_id": 2026000001,
    "game_date_utc": "2026-12-30T23:00:00Z",
    "season": "20262027",
    "home_team": "TOR",
    "away_team": "BOS",
}


def _apiweb_player(pid, first, last, goals, assists, shots, toi, pp_toi):
    return {
        "playerId": pid,
        "firstName": {"default": first},
        "lastName": {"default": last},
        "sweaterNumber": 97,
        "position": "C",
        "stats": {
            "evenStrength": {"goals": goals, "assists": assists, "shots": shots, "timeOnIce": toi},
            "powerPlay": {"goals": 0, "assists": 0, "shots": 0, "timeOnIce": pp_toi},
            "shorthanded": {"goals": 0, "assists": 0, "shots": 0, "timeOnIce": "00:30"},
        },
    }


def _apiweb_boxscore():
    return {
        "gameState": "OFF",
        "homeTeam": {"abbrev": "TOR", "score": 4},
        "awayTeam": {"abbrev": "BOS", "score": 2},
        "playerByGameStats": {
            "homeTeam": {
                "forwards": [_apiweb_player(8478402, "Connor", "McDavid", 1, 2, 5, "18:22", "02:10")],
                "defense": [_apiweb_player(8475166, "Morgan", "Rielly", 0, 1, 3, "21:05", "01:40")],
                "goalies": [
                    {
                        "playerId": 8479123,
                        "stats": {"all": {"shotsAgainst": 30, "savePercentage": 0.933}},
                    }
                ],
            },
            "awayTeam": {
                "forwards": [_apiweb_player(8471675, "David", "Pastrnak", 1, 0, 6, "19:14", "03:00")],
                "defense": [_apiweb_player(8478423, "Charlie", "McAvoy", 0, 0, 2, "22:41", "02:00")],
                "goalies": [
                    {
                        "playerId": 8476795,
                        "stats": {"all": {"shotsAgainst": 34, "savePercentage": 0.882}},
                    }
                ],
            },
        },
    }


def test_apiweb_boxscore_parses_skaters():
    rows = parse_boxscore_to_skater_logs(_apiweb_boxscore(), META)
    assert len(rows) == 4  # 2 joueurs par équipe
    by_name = {r["player_name"]: r for r in rows}
    mcd = by_name["Connor McDavid"]
    assert mcd["player_id"] == 8478402
    assert mcd["team"] == "TOR" and mcd["opponent"] == "BOS"
    assert mcd["goals"] == 1 and mcd["assists"] == 2 and mcd["points"] == 3
    assert mcd["shots"] == 5
    # TOI api-web en MM:SS -> secondes ; total = ES 18:22 + PP 02:10 + SH 00:30
    assert mcd["toi_seconds"] == 1262.0
    assert mcd["pp_toi_seconds"] == 130.0
    # Gardien adverse = gardien BOS
    assert mcd["opponent_goalie_id"] == 8476795
    assert mcd["opponent_goalie_sv_pct"] == 0.882
    assert mcd["opponent_goalie_shots_against"] == 34


def test_apiweb_boxscore_missing_toi_defaults_zero():
    box = _apiweb_boxscore()
    del box["playerByGameStats"]["homeTeam"]["forwards"][0]["stats"]["evenStrength"]["timeOnIce"]
    rows = parse_boxscore_to_skater_logs(box, META)
    mcd = [r for r in rows if r["player_name"] == "Connor McDavid"][0]
    # TOI = somme des autres situations restantes (PP 02:10 + SH 00:30 = 160 s)
    assert mcd["toi_seconds"] == 160.0


def test_apiweb_all_block_not_double_counted():
    """Si l'API fournit 'all', on l'utilise seul (pas de double comptage)."""
    box = _apiweb_boxscore()
    player = box["playerByGameStats"]["homeTeam"]["forwards"][0]
    player["stats"]["all"] = {
        "goals": 2, "assists": 1, "shots": 9, "timeOnIce": "20:00",
    }
    rows = parse_boxscore_to_skater_logs(box, META)
    mcd = [r for r in rows if r["player_name"] == "Connor McDavid"][0]
    assert (mcd["goals"], mcd["assists"], mcd["shots"]) == (2, 1, 9)
    assert mcd["toi_seconds"] == 1200.0


def test_statsapi_boxscore_parses_skaters():
    box = {
        "teams": {
            "home": {
                "team": {"abbreviation": "TOR"},
                "players": {
                    "ID8478402": {
                        "person": {"id": 8478402, "fullName": "Connor McDavid"},
                        "stats": {
                            "skaterStats": {
                                "timeOnIce": "18:22",
                                "powerPlayTimeOnIce": "02:10",
                                "shots": 5,
                                "goals": 1,
                                "assists": 2,
                                "primaryAssists": 1,
                                "faceOffWins": 11,
                                "faceoffTaken": 20,
                            }
                        },
                    }
                },
            },
            "away": {
                "team": {"abbreviation": "BOS"},
                "players": {
                    "ID8471675": {
                        "person": {"id": 8471675, "fullName": "David Pastrnak"},
                        "stats": {
                            "skaterStats": {
                                "timeOnIce": "19:14",
                                "powerPlayTimeOnIce": "03:00",
                                "shots": 6,
                                "goals": 1,
                                "assists": 0,
                                "primaryAssists": 0,
                                "faceOffWins": 2,
                                "faceoffTaken": 4,
                            }
                        },
                    }
                },
            },
        }
    }
    rows = parse_statsapi_boxscore(box, META)
    assert len(rows) == 2
    mcd = rows[0]
    assert mcd["toi_seconds"] == 1102.0
    assert mcd["pp_toi_seconds"] == 130.0
    assert mcd["faceoffs_won"] == 11 and mcd["faceoffs_lost"] == 9
    assert mcd["team"] == "TOR" and mcd["opponent"] == "BOS"
    assert mcd["opponent_goalie_sv_pct"] is np.nan or pd.isna(mcd["opponent_goalie_sv_pct"])


def test_future_boxscore_without_players_yields_no_rows():
    # gameState FUT : pas de clé playerByGameStats -> aucune ligne (pas de crash)
    box = {"gameState": "FUT", "homeTeam": {"abbrev": "TOR"}, "awayTeam": {"abbrev": "BOS"}}
    assert parse_boxscore_to_skater_logs(box, META) == []


def test_schedule_dedupes_games(monkeypatch):
    """Le schedule api-web renvoie la semaine entière : on ne doit compter
    chaque game_id qu'une seule fois."""
    from src.ingestion.nhl_api import NhlApiClient

    def fake_schedule(date_iso):
        return {
            "gameWeek": [
                {
                    "date": date_iso,
                    "games": [
                        {
                            "id": 2026000111 + int(date_iso[-2:]),
                            "startTimeUTC": f"{date_iso}T23:00:00Z",
                            "season": "20262027",
                            "homeTeam": {"abbrev": "TOR"},
                            "awayTeam": {"abbrev": "BOS"},
                        },
                        {
                            "id": 2026000200,  # même match renvoyé sur plusieurs jours
                            "startTimeUTC": "2026-12-31T23:00:00Z",
                            "season": "20262027",
                            "homeTeam": {"abbrev": "MTL"},
                            "awayTeam": {"abbrev": "VGK"},
                        },
                    ],
                }
            ]
        }

    client = NhlApiClient(cache_dir="/tmp/test-nhl-cache-xyz")
    monkeypatch.setattr(client, "get_schedule", fake_schedule)
    games = client.fetch_season_game_ids("2026-12-29", "2027-01-02")
    ids = [g["game_id"] for g in games]
    assert len(ids) == len(set(ids))
    assert len(ids) >= 4
    assert ids.count(2026000200) == 1


def test_manual_template_imports_and_matches():
    """Le template CSV manuel est valide de bout en bout (schéma + matching)."""
    from pathlib import Path

    from src.ingestion.betclic_scraper import (
        apply_matching,
        generate_dry_run_references,
        import_manual_file,
        normalize_market_records,
    )

    template = Path(__file__).resolve().parent.parent / "data" / "manual_betclic" / "template.csv"
    records = import_manual_file(template)
    markets = normalize_market_records(records)
    assert len(markets) == 5
    matched = apply_matching(markets, reference_names=generate_dry_run_references())
    statuses = matched["match_status"].value_counts().to_dict()
    # Template = exemples seulement appariables : 2 joueurs NHL + 3 marchés 1X2
    assert statuses.get("MATCHED", 0) == 5
    assert statuses.get("UNMATCHED", 0) == 0
