"""Ingestion football (résultats / stats) avec cache local.

- Fournisseur optionnel alimenté par ``FOOTBALL_DATA_API_KEY`` (football-data.org).
- Mode ``--dry-run`` : fixtures déterministes sans réseau.
- Schéma commun : game_id, game_date_utc, season, league, home_team, away_team,
  home_goals, away_goals, xg_home, xg_away (xG optionnel / NaN si indisponible).
"""

from __future__ import annotations

import os
from datetime import timedelta
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import requests

from src.ingestion.nhl_api import JsonCache, save_dataset

FOOTBALL_MATCH_COLUMNS = [
    "game_id", "game_date_utc", "season", "league", "home_team", "away_team",
    "home_goals", "away_goals", "xg_home", "xg_away",
]


class FootballDataClient:
    """Client football-data.org (clé API via variable d'environnement)."""

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str = "https://api.football-data.org/v4",
        timeout: float = 15.0,
        cache_dir: str | Path = "./cache/football",
    ):
        self.api_key = api_key or os.getenv("FOOTBALL_DATA_API_KEY", "")
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.cache = JsonCache(cache_dir)
        self.session = requests.Session()
        if self.api_key:
            self.session.headers.update({"X-Auth-Token": self.api_key})

    def get_competitions_matches(
        self, competition_code: str = "PL", season: str | None = None
    ) -> dict[str, Any]:
        if not self.api_key:
            raise RuntimeError("FOOTBALL_DATA_API_KEY absente : utiliser --dry-run ou un import manuel")
        url = f"{self.base_url}/competitions/{competition_code}/matches"
        cached = self.cache.get(url)
        if cached is not None:
            return cached
        params = {"season": season} if season else None
        resp = self.session.get(url, params=params, timeout=self.timeout)
        resp.raise_for_status()
        data = resp.json()
        self.cache.set(url, data)
        return data

    def to_matches_df(self, payload: dict[str, Any], league: str) -> pd.DataFrame:
        rows = []
        for m in payload.get("matches", []):
            score = (m.get("score") or {}).get("fullTime") or {}
            home, away = score.get("home"), score.get("away")
            if home is None or away is None:
                continue
            rows.append(
                {
                    "game_id": m.get("id"),
                    "game_date_utc": m.get("utcDate"),
                    "season": (m.get("season") or {}).get("startDate", "")[:4],
                    "league": league,
                    "home_team": (m.get("homeTeam") or {}).get("shortName") or (m.get("homeTeam") or {}).get("name"),
                    "away_team": (m.get("awayTeam") or {}).get("shortName") or (m.get("awayTeam") or {}).get("name"),
                    "home_goals": int(home),
                    "away_goals": int(away),
                    "xg_home": np.nan,  # xG non fourni par cette API
                    "xg_away": np.nan,
                }
            )
        return pd.DataFrame(rows, columns=FOOTBALL_MATCH_COLUMNS)


def generate_dry_run_dataset(
    n_matches: int = 320,
    seed: int = 42,
    start_date: str = "2024-08-16",
) -> pd.DataFrame:
    """Fixtures football déterministes (avec xG simulé pour tester la branche xG)."""
    rng = np.random.default_rng(seed)
    teams = ["Arsenal", "Aston Villa", "Chelsea", "Liverpool", "Man City",
             "Newcastle", "Tottenham", "Man Utd"]
    start = pd.Timestamp(start_date, tz="UTC")
    rows = []
    for i in range(n_matches):
        home, away = rng.choice(teams, size=2, replace=False)
        xg_h = float(np.clip(rng.gamma(2.2, 0.65), 0.1, 4.5))
        xg_a = float(np.clip(rng.gamma(2.0, 0.60), 0.1, 4.5))
        rows.append(
            {
                "game_id": 100000 + i,
                "game_date_utc": start + timedelta(days=int(i * 7 / 8)),
                "season": "2024",
                "league": "PL",
                "home_team": home,
                "away_team": away,
                "home_goals": int(rng.poisson(xg_h)),
                "away_goals": int(rng.poisson(xg_a)),
                "xg_home": round(xg_h, 3),
                "xg_away": round(xg_a, 3),
            }
        )
    return pd.DataFrame(rows, columns=FOOTBALL_MATCH_COLUMNS).sort_values("game_date_utc").reset_index(drop=True)


def run_ingest(
    cfg: dict,
    dry_run: bool = False,
    competition: str = "PL",
    season: str | None = None,
) -> dict[str, Any]:
    """Point d'entrée CLI : ingestion football + cache disque."""
    out_dir = Path(cfg["paths"].get("raw_football_dir", "./cache/football"))
    if dry_run:
        df = generate_dry_run_dataset()
    else:
        client = FootballDataClient(
            base_url=cfg.get("football", {}).get("base_url", "https://api.football-data.org/v4"),
            timeout=cfg.get("http", {}).get("timeout_seconds", 15.0),
            cache_dir=out_dir,
        )
        payload = client.get_competitions_matches(competition, season)
        df = client.to_matches_df(payload, competition)
    files = save_dataset(df, out_dir, "football_matches")
    return {
        "sport": "football",
        "mode": "dry-run" if dry_run else "live",
        "matches": len(df),
        "files": [str(p) for p in files],
    }
