"""Ingestion de l'API officielle NHL (api-web.nhle.com) avec cache local.

- Endpoints publics : calendrier, boxscores (feuilles de match), classements.
- Cache JSON (clé = hash de l'URL) + export Parquet/CSV pour les features.
- Timeouts, retries avec backoff et rate-limiting.
- Mode ``--dry-run`` : fixtures synthétiques déterministes, aucun accès réseau.
"""

from __future__ import annotations

import hashlib
import json
import time
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import requests

DEFAULT_BASE_URL = "https://api-web.nhle.com/v1"

SKATER_LOG_COLUMNS = [
    "game_id", "game_date_utc", "season", "player_id", "player_name", "team",
    "opponent", "home_away", "toi_seconds", "pp_toi_seconds", "shots",
    "shots_on_goal", "goals", "assists", "primary_assists", "points",
    "faceoffs_won", "faceoffs_lost", "opponent_goalie_id",
    "opponent_goalie_sv_pct", "opponent_goalie_shots_against", "line_mate_ids",
]


def _to_seconds(mmss: str | None) -> float:
    """Convertit 'MM:SS' (NHL API) en secondes ; tolère None / formats aberrants."""
    if not mmss or not isinstance(mmss, str) or ":" not in mmss:
        return 0.0
    try:
        minutes, seconds = mmss.split(":", 1)
        return float(minutes) * 60.0 + float(seconds)
    except ValueError:
        return 0.0


class JsonCache:
    """Cache fichier JSON local, sans dépendance réseau."""

    def __init__(self, root: str | Path):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)

    def path(self, key: str) -> Path:
        digest = hashlib.sha256(key.encode("utf-8")).hexdigest()[:24]
        return self.root / f"{digest}.json"

    def get(self, key: str) -> Any | None:
        p = self.path(key)
        if not p.exists():
            return None
        try:
            return json.loads(p.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return None

    def set(self, key: str, value: Any) -> Path:
        p = self.path(key)
        tmp = p.with_suffix(".tmp")
        tmp.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
        tmp.replace(p)
        return p


def save_dataset(df: pd.DataFrame, directory: str | Path, name: str) -> list[Path]:
    """Sauvegarde un DataFrame en Parquet + CSV (miroir lisible)."""
    out = Path(directory)
    out.mkdir(parents=True, exist_ok=True)
    paths = []
    try:
        pq = out / f"{name}.parquet"
        df.to_parquet(pq, index=False)
        paths.append(pq)
    except ImportError:
        pass
    csv = out / f"{name}.csv"
    df.to_csv(csv, index=False)
    paths.append(csv)
    return paths


class NhlApiClient:
    """Client tolérant aux changements de schéma de l'API NHL."""

    def __init__(
        self,
        base_url: str = DEFAULT_BASE_URL,
        timeout: float = 15.0,
        rate_limit_per_sec: float = 4.0,
        cache_dir: str | Path = "./cache/nhl",
        max_retries: int = 3,
        backoff_seconds: float = 1.5,
        session: requests.Session | None = None,
    ):
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.min_interval = 1.0 / max(rate_limit_per_sec, 0.1)
        self.cache = JsonCache(cache_dir)
        self.max_retries = max_retries
        self.backoff_seconds = backoff_seconds
        self.session = session or requests.Session()
        self._last_request = 0.0

    def get(self, endpoint: str, use_cache: bool = True) -> dict[str, Any]:
        url = f"{self.base_url}/{endpoint.lstrip('/')}"
        if use_cache:
            cached = self.cache.get(url)
            if cached is not None:
                return cached
        wait = self.min_interval - (time.monotonic() - self._last_request)
        if wait > 0:
            time.sleep(wait)
        last_err: Exception | None = None
        for attempt in range(self.max_retries):
            try:
                resp = self.session.get(url, timeout=self.timeout)
                if resp.status_code == 429 or resp.status_code >= 500:
                    raise requests.HTTPError(f"HTTP {resp.status_code}", response=resp)
                resp.raise_for_status()
                data = resp.json()
                if use_cache:
                    self.cache.set(url, data)
                self._last_request = time.monotonic()
                return data
            except (requests.RequestException, ValueError) as exc:
                last_err = exc
                self._last_request = time.monotonic()
                if attempt + 1 < self.max_retries:
                    time.sleep(self.backoff_seconds * (2**attempt))
        raise RuntimeError(f"Échec NHL API ({url}) après {self.max_retries} tentatives : {last_err}")

    def get_schedule(self, date_iso: str) -> dict[str, Any]:
        """Calendrier pour une date 'YYYY-MM-DD'."""
        return self.get(f"schedule/{date_iso}")

    def get_boxscore(self, game_id: int | str) -> dict[str, Any]:
        """Feuille de match ('boxscore') d'une partie."""
        return self.get(f"gamecenter/{game_id}/boxscore")

    def get_standings(self, season: str) -> dict[str, Any]:
        return self.get(f"standings/{season}")

    def fetch_season_game_ids(self, start_date: str, end_date: str) -> list[dict[str, Any]]:
        """Liste des matchs sur une plage de dates (tolérance aux erreurs réseau)."""
        games: list[dict[str, Any]] = []
        cur = datetime.fromisoformat(start_date).date()
        end = datetime.fromisoformat(end_date).date()
        while cur <= end:
            try:
                sched = self.get_schedule(cur.isoformat())
            except RuntimeError:
                cur += timedelta(days=1)
                continue
            for day in sched.get("gameWeek", []):
                for g in day.get("games", []):
                    games.append(
                        {
                            "game_id": g.get("id"),
                            "game_date_utc": g.get("startTimeUTC"),
                            "season": g.get("season"),
                            "home_team": (g.get("homeTeam") or {}).get("abbrev"),
                            "away_team": (g.get("awayTeam") or {}).get("abbrev"),
                        }
                    )
            cur += timedelta(days=1)
        return games


def parse_boxscore_to_skater_logs(
    boxscore: dict[str, Any], game_meta: dict[str, Any]
) -> list[dict[str, Any]]:
    """Extrait les lignes joueurs d'une boxscore NHL dans le schéma commun.

    Tolérant : toute clé absente prend une valeur par défaut ; ne lève pas si
    l'API change un sous-champ mineur.
    """
    rows: list[dict[str, Any]] = []
    for side, opp_side in (("homeTeam", "awayTeam"), ("awayTeam", "homeTeam")):
        team = (boxscore.get(side) or {})
        opp = (boxscore.get(opp_side) or {})
        team_abbrev = team.get("abbrev") or game_meta.get("home_team" if side == "homeTeam" else "away_team")
        opp_abbrev = opp.get("abbrev") or game_meta.get("away_team" if side == "homeTeam" else "home_team")
        goalies = opp.get("goalies") or []
        goalie = goalies[0] if goalies else {}
        goalie_id = goalie.get("id")
        sv_pct = (goalie.get("stats") or {}).get("savePercentage")
        shots_against = (goalie.get("stats") or {}).get("shotsAgainst")
        for player in team.get("players") or []:
            stats = player.get("stats") or {}
            sk = stats.get("skaterStats") or {}
            if not sk:
                continue
            pid = player.get("id")
            goals = int(sk.get("goals") or 0)
            assists = int(sk.get("assists") or 0)
            rows.append(
                {
                    "game_id": game_meta.get("game_id"),
                    "game_date_utc": game_meta.get("game_date_utc"),
                    "season": game_meta.get("season"),
                    "player_id": pid,
                    "player_name": player.get("fullName") or "",
                    "team": team_abbrev,
                    "opponent": opp_abbrev,
                    "home_away": "home" if side == "homeTeam" else "away",
                    "toi_seconds": _to_seconds(sk.get("timeOnIce")),
                    "pp_toi_seconds": _to_seconds(sk.get("powerPlayTimeOnIce")),
                    "shots": int(sk.get("shots") or 0),
                    "shots_on_goal": int(sk.get("shots") or 0),
                    "goals": goals,
                    "assists": assists,
                    "primary_assists": int(sk.get("primaryAssists") or 0),
                    "points": goals + assists,
                    "faceoffs_won": int(sk.get("faceOffWins") or 0),
                    "faceoffs_lost": int(sk.get("faceoffTaken") or 0) - int(sk.get("faceOffWins") or 0),
                    "opponent_goalie_id": goalie_id,
                    "opponent_goalie_sv_pct": float(sv_pct) if sv_pct is not None else np.nan,
                    "opponent_goalie_shots_against": float(shots_against) if shots_against is not None else np.nan,
                    "line_mate_ids": "",
                }
            )
    return rows


def generate_dry_run_dataset(
    n_teams: int = 8,
    n_games: int = 240,
    seed: int = 42,
    start_date: str = "2024-10-01",
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Fixtures déterministes : calendrier + logs patineurs (mode --dry-run)."""
    rng = np.random.default_rng(seed)
    teams = ["BOS", "BUF", "DET", "FLA", "NYR", "TBL", "TOR", "VGK"][:n_teams]
    players_per_team = 12
    players = []
    for t in teams:
        for k in range(players_per_team):
            players.append((f"{t}{k:02d}", f"Player {t} {k + 1}", t, k < 6))

    start = pd.Timestamp(start_date, tz="UTC")
    games = []
    logs = []
    for g in range(n_games):
        game_id = 2024000001 + g
        date = start + timedelta(days=int(g * 4 / n_teams))
        home, away = rng.choice(teams, size=2, replace=False)
        home_goals = int(rng.poisson(2.8))
        away_goals = int(rng.poisson(2.6))
        games.append(
            {
                "game_id": game_id,
                "game_date_utc": date + timedelta(hours=1),
                "season": "20242025",
                "home_team": home,
                "away_team": away,
                "home_goals": home_goals,
                "away_goals": away_goals,
                "venue": home,
            }
        )
        for side, team, opp, ha, opp_goals in (
            ("home", home, away, "home", away_goals),
            ("away", away, home, "away", home_goals),
        ):
            goalie_sv = float(rng.uniform(0.885, 0.935))
            goalie_sa = float(rng.uniform(24, 40))
            goalie_id = f"G{opp}"
            lineup = [p for p in players if p[2] == team]
            for pid, pname, _, top_line in lineup:
                toi = float(rng.normal(1150 if top_line else 780, 130))
                pp_toi = float(rng.uniform(90, 240) if top_line else rng.uniform(0, 90))
                shots = int(rng.poisson(2.6 if top_line else 1.3))
                goals = int(rng.binomial(shots, 0.09 if top_line else 0.05))
                assists = int(rng.poisson(0.55 if top_line else 0.22))
                fo_won = int(rng.poisson(5.0))
                fo_lost = int(rng.poisson(5.5))
                mates = [x[0] for x in lineup if x[0] != pid][:5]
                logs.append(
                    {
                        "game_id": game_id,
                        "game_date_utc": date + timedelta(hours=1),
                        "season": "20242025",
                        "player_id": pid,
                        "player_name": pname,
                        "team": team,
                        "opponent": opp,
                        "home_away": ha,
                        "toi_seconds": max(120.0, toi),
                        "pp_toi_seconds": min(pp_toi, max(120.0, toi)),
                        "shots": shots,
                        "shots_on_goal": shots,
                        "goals": goals,
                        "assists": assists,
                        "primary_assists": int(rng.binomial(assists, 0.65)),
                        "points": goals + assists,
                        "faceoffs_won": fo_won,
                        "faceoffs_lost": fo_lost,
                        "opponent_goalie_id": goalie_id,
                        "opponent_goalie_sv_pct": goalie_sv,
                        "opponent_goalie_shots_against": goalie_sa,
                        "line_mate_ids": "|".join(mates),
                    }
                )
    games_df = pd.DataFrame(games).sort_values("game_date_utc").reset_index(drop=True)
    logs_df = pd.DataFrame(logs)
    logs_df = logs_df[SKATER_LOG_COLUMNS].sort_values(["game_date_utc", "player_id"]).reset_index(drop=True)
    return games_df, logs_df


def run_ingest(
    cfg: dict,
    dry_run: bool = False,
    start_date: str = "2024-10-01",
    end_date: str = "2025-04-15",
    max_games: int | None = None,
) -> dict[str, Any]:
    """Point d'entrée CLI : ingestion NHL (live ou dry-run) + cache disque."""
    paths = cfg["paths"]
    nhl = cfg.get("nhl", {})
    http = cfg.get("http", {})
    out_dir = Path(paths.get("raw_nhl_dir", "./cache/nhl"))

    if dry_run:
        games_df, logs_df = generate_dry_run_dataset(n_games=max_games or 240)
        if max_games is not None:
            ids = set(games_df["game_id"].head(max_games))
            logs_df = logs_df[logs_df["game_id"].isin(ids)].reset_index(drop=True)
    else:
        client = NhlApiClient(
            base_url=nhl.get("api_base_url", DEFAULT_BASE_URL),
            timeout=http.get("timeout_seconds", 15.0),
            rate_limit_per_sec=http.get("nhl_rate_limit_per_sec", 4.0),
            cache_dir=out_dir,
            max_retries=http.get("max_retries", 3),
            backoff_seconds=http.get("backoff_seconds", 1.5),
        )
        meta = client.fetch_season_game_ids(start_date, end_date)
        if max_games:
            meta = meta[:max_games]
        game_rows, log_rows = [], []
        for m in meta:
            try:
                box = client.get_boxscore(m["game_id"])
            except RuntimeError:
                continue
            game_rows.append(
                {
                    **m,
                    "home_goals": (box.get("homeTeam") or {}).get("score"),
                    "away_goals": (box.get("awayTeam") or {}).get("score"),
                    "venue": (box.get("homeTeam") or {}).get("abbrev"),
                }
            )
            log_rows.extend(parse_boxscore_to_skater_logs(box, m))
        games_df = pd.DataFrame(game_rows)
        logs_df = pd.DataFrame(log_rows, columns=SKATER_LOG_COLUMNS)

    game_files = save_dataset(games_df, out_dir, "nhl_games")
    log_files = save_dataset(logs_df, out_dir, "nhl_skater_game_logs")
    return {
        "sport": "nhl",
        "mode": "dry-run" if dry_run else "live",
        "games": len(games_df),
        "skater_rows": len(logs_df),
        "files": [str(p) for p in game_files + log_files],
    }
