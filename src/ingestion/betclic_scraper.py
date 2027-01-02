"""Extraction et normalisation des marchés publics Betclic (module isolé).

Responsabilité unique : transformer des cotes publiques (scraping HTML tolérant
au DOM, ou import manuel JSON/CSV en fallback anti-bot) en un schéma commun,
puis apparier les noms d'équipes/joueurs avec une règle conservatrice.

Règle d'or anti-biais : sous le seuil de confiance, ``match_status = UNMATCHED``
et le pari est exclu de toute décision de mise (jamais de devinette).

Respect technique & légal : pages publiques uniquement, rate-limiting, timeouts,
cache local, pas de contournement actif de protections anti-bot.
"""

from __future__ import annotations

import csv
import json
import re
import time
import unicodedata
from datetime import datetime, timezone
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any

import pandas as pd
import requests

from src.ingestion.nhl_api import save_dataset

MARKET_COLUMNS = [
    "event_id", "sport", "league", "start_time_utc", "market_type",
    "selection", "player_name", "line", "odds_decimal", "scraped_at_utc",
]

# Sélecteurs CSS isolés : faciles à mettre à jour si le DOM public change.
# Structure réelle observée (diagnostic 2027-01) : a.cardEvent[data-qa=event-card]
# portant data-match-id, cotes dans div.market_odds > bc-button-wrapper > .oddValue
# avec le libellé collé à la valeur ('Arsenal 1,14', 'Nul 7,00').
DEFAULT_SELECTORS = {
    "event_card": (
        "[data-qa='event-card'], a.cardEvent, [data-testid='event-card'], "
        "[data-testid*='event'], .event-card, .bet-event, [class*='eventCard']"
    ),
    "selection": (
        "[data-testid='selection'], [data-testid*='selection'], .selection, .outcome, "
        "[data-testid*='outcome'], [class*='outcome'], [class*='selection'], [class*='market']"
    ),
    "odds": (
        "[data-testid='odds'], [data-testid*='odd'], .odds, .price, "
        "[class*='odd'], [class*='Odds'], [class*='price'], [class*='quote']"
    ),
}

# 'Arsenal 1,14' -> label='Arsenal', valeur=1,14 ; tolère l'espace insécable.
_ODDS_TEXT_RE = re.compile(r"^(?P<label>.+?)[\s\u00a0]+(?P<value>\d{1,3}(?:[,.]\d{1,2})?)$")

# Attributs porteurs d'identité / de date, par priorité.
_EVENT_ID_ATTRS = ("data-event-id", "data-match-id", "data-eventid")
_START_ATTRS = ("data-start-time", "data-datetime", "data-date")

# Libellés de marchés Betclic -> market_type du schéma commun.
_MARKET_LABEL_MAP = {
    "1n2": "1x2",
    "1x2": "1x2",
    "double chance": "double_chance",
    "plusmoins": "over_under",
    "overunder": "over_under",
    "les deux equipes marquent": "btts",
    "btts": "btts",
}


def _parse_selection_and_odds(text: str) -> tuple[str, float] | None:
    """Extrait ``(libellé, cote)`` d'un texte du type 'Arsenal 1,14' ou 'Nul 7,00'."""
    t = " ".join(str(text).replace("\xa0", " ").split())
    m = _ODDS_TEXT_RE.match(t)
    if not m:
        return None
    try:
        odds = float(m.group("value").replace(",", "."))
    except ValueError:
        return None
    label = m.group("label").strip()
    if not 1.01 <= odds <= 101.0 or not label:
        return None
    return label, odds


def _map_market_label(label: str) -> str:
    """Traduit un libellé de marché Betclic en market_type du schéma commun."""
    if not label:
        return ""
    return _MARKET_LABEL_MAP.get(normalize_name(label), "")


class ScraperBlockedError(RuntimeError):
    """Le scraping public est indisponible ou bloqué : basculer sur l'import manuel."""


def normalize_name(text: str) -> str:
    """Normalise un nom d'équipe/joueur : minuscules, sans accents ni ponctuation."""
    if text is None or (isinstance(text, float) and pd.isna(text)):
        return ""
    s = unicodedata.normalize("NFKD", str(text)).encode("ascii", "ignore").decode("ascii")
    s = s.lower().strip()
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def match_entity(
    query: str,
    candidates: list[str] | dict[str, str],
    min_confidence: float = 0.90,
    aliases: dict[str, str] | None = None,
) -> tuple[str | None, float]:
    """Appariement fuzzy conservateur (ratio de séquence + chevauchement de tokens).

    Parameters
    ----------
    query : nom à apparier (Betclic).
    candidates : liste de noms de référence ou dict ``canonical -> alias``.
    min_confidence : seuil en dessous duquel on retourne ``(None, score)``.
    aliases : mapping optionnel ``alias_normalisé -> canonique``.

    Returns
    -------
    ``(nom_canonique_ou_None, score)``. Si None : exclure le pari.
    """
    q = normalize_name(query)
    if not q or not candidates:
        return None, 0.0
    if aliases:
        q = normalize_name(aliases.get(q, q))
    items = list(candidates.keys()) if isinstance(candidates, dict) else list(candidates)
    best_name, best_score = None, 0.0
    q_tokens = set(q.split())
    for name in items:
        cand = normalize_name(name)
        if not cand:
            continue
        if aliases:
            cand = normalize_name(aliases.get(cand, cand))
        seq = SequenceMatcher(None, q, cand).ratio()
        c_tokens = set(cand.split())
        jaccard = len(q_tokens & c_tokens) / max(len(q_tokens | c_tokens), 1)
        score = 0.7 * seq + 0.3 * jaccard
        if q == cand:
            score = 1.0
        if score > best_score:
            best_name, best_score = name, score
    if best_score < min_confidence:
        return None, round(best_score, 4)
    return best_name, round(best_score, 4)


def normalize_market_records(records: list[dict[str, Any]]) -> pd.DataFrame:
    """Valide et aligne les enregistrements sur le schéma commun Betclic."""
    if not records:
        return pd.DataFrame(columns=MARKET_COLUMNS)
    df = pd.DataFrame(records)
    missing = [c for c in MARKET_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Schéma Betclic incomplet, colonnes manquantes : {missing}")
    out = df[MARKET_COLUMNS].copy()
    out["odds_decimal"] = pd.to_numeric(out["odds_decimal"], errors="coerce")
    if out["odds_decimal"].isna().any() or (out["odds_decimal"] <= 1.0).any():
        raise ValueError("Cote décimale invalide (<= 1 ou non numérique)")
    out["start_time_utc"] = pd.to_datetime(out["start_time_utc"], utc=True, errors="coerce")
    # Date manquante tolérée (NaT) : le DOM Betclic n'expose pas toujours
    # l'heure de début. Jamais inventée — en aval, predict utilise l'heure de
    # scrape comme borne anti-fuite et les marchés non reliables restent
    # UNMATCHED (exclu de toute mise).
    out["scraped_at_utc"] = pd.to_datetime(out["scraped_at_utc"], utc=True, errors="raise")
    out["player_name"] = out["player_name"].fillna("")
    out["line"] = out["line"].fillna("")
    return out


def import_manual_file(path: str | Path) -> list[dict[str, Any]]:
    """Fallback manuel JSON (liste d'objets) ou CSV issu d'un export Betclic."""
    p = Path(path)
    if not p.exists():
        raise FileNotFoundError(f"Fichier manuel Betclic introuvable : {p}")
    if p.suffix.lower() == ".json":
        data = json.loads(p.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            data = data.get("markets", [])
        if not isinstance(data, list):
            raise ValueError("JSON attendu : liste d'objets de marchés")
        return data
    if p.suffix.lower() == ".csv":
        with p.open(encoding="utf-8", newline="") as fh:
            return list(csv.DictReader(fh))
    raise ValueError("Format manuel supporté : .json ou .csv")


class BetclicPublicScraper:
    """Scraper isolé des pages publiques (DOM configurable, sans contournement actif)."""

    def __init__(
        self,
        base_url: str = "https://www.betclic.fr",
        timeout: float = 15.0,
        rate_limit_per_sec: float = 1.0,
        selectors: dict[str, str] | None = None,
        user_agent: str = "QuantResearchBot/0.1 (local-use)",
    ):
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.min_interval = 1.0 / max(rate_limit_per_sec, 0.1)
        self.selectors = selectors or DEFAULT_SELECTORS
        self.session = requests.Session()
        self.session.headers.update({"User-Agent": user_agent})
        self._last_request = 0.0

    def fetch_page(self, path: str = "/") -> str:
        url = f"{self.base_url}/{path.lstrip('/')}"
        wait = self.min_interval - (time.monotonic() - self._last_request)
        if wait > 0:
            time.sleep(wait)
        try:
            resp = self.session.get(url, timeout=self.timeout)
            self._last_request = time.monotonic()
        except requests.RequestException as exc:
            raise ScraperBlockedError(f"Erreur réseau Betclic ({url}) : {exc}") from exc
        if resp.status_code != 200:
            raise ScraperBlockedError(
                f"HTTP {resp.status_code} sur {url} : utiliser le fallback manuel CSV/JSON"
            )
        if "captcha" in resp.text.lower() and len(resp.text) < 20000:
            raise ScraperBlockedError("Protection anti-bot détectée : utiliser le fallback manuel CSV/JSON")
        return resp.text

    def fetch_page_dynamic(self, path: str = "/", wait_seconds: float = 8.0) -> str:
        """Récupère le HTML **rendu** via Playwright/Chromium (pages JS type SPA).

        Betclic charge ses cotes en JavaScript : une simple requête HTTP ne
        contient pas les cartes de marchés. Ce rendu navigateur reste un usage
        public et passif (aucun contournement actif de protections).
        """
        try:
            from playwright.sync_api import sync_playwright
        except ImportError as exc:
            raise ScraperBlockedError(
                "Playwright non installé : lancer `.venv\\Scripts\\python -m playwright install chromium` "
                "(Windows) ou `.venv/bin/playwright install chromium` (Linux/macOS), "
                "puis réessayer — ou fournir --manual-file."
            ) from exc
        url = f"{self.base_url}/{path.lstrip('/')}"
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            try:
                page = browser.new_page(user_agent=self.session.headers.get("User-Agent"))
                page.goto(url, timeout=max(self.timeout, 20) * 1000, wait_until="domcontentloaded")
                first_odds_selector = self.selectors["odds"].split(",")[0].strip()
                try:
                    page.wait_for_selector(first_odds_selector, timeout=wait_seconds * 1000)
                except Exception:
                    pass  # sélecteur absent : on exporte le HTML rendu quand même
                return page.content()
            finally:
                browser.close()

    def parse_markets(self, html: str, scraped_at: str | None = None) -> list[dict[str, Any]]:
        """Parse les marchés ; retourne [] si aucun schéma connu ne correspond.

        Stratégie **bottom-up** : partir des éléments de cote (feuilles) et
        remonter le DOM pour collecter les métadonnées fiables :
        - identité de l'événement : ``data-event-id`` / ``data-match-id`` /
          ``data-eventid`` (ou ``mms<id>`` dans un ``href`` d'ancêtre) ;
        - date : attributs ``data-start-time``/``data-datetime``/``data-date``,
          sinon un ``<time datetime=...>`` dans le conteneur de l'événement ;
          si aucune date fiable -> ``start_time_utc`` vide (NaT), **jamais
          inventée** (predict utilisera l'heure de scrape comme borne) ;
        - libellé du marché le plus proche (classe contenant 'market') traduit
          en ``market_type`` du schéma commun ('1N2' -> '1x2', etc.).

        Règle d'or : une cote sans identifiant d'événement fiable est ignorée.
        Les sélecteurs sont externisés ; ``tools/dump_betclic_html.py`` aide à
        les adapter si le DOM change encore.
        """
        try:
            from bs4 import BeautifulSoup
        except ImportError as exc:
            raise ScraperBlockedError("beautifulsoup4 requis pour le parsing HTML") from exc
        soup = BeautifulSoup(html, "html.parser")
        now = scraped_at or datetime.now(timezone.utc).isoformat()
        return self._parse_from_odds_upward(soup, now)

    def _parse_from_odds_upward(self, soup: Any, now: str) -> list[dict[str, Any]]:
        """Collecte les cotes feuilles puis remonte vers leurs métadonnées."""
        records: list[dict[str, Any]] = []
        odds_els = soup.select(self.selectors["odds"])
        # Feuilles uniquement : les conteneurs (div.market_odds, wrappers) dont
        # les descendants portent eux-mêmes des cotes ne sont pas des cotes.
        leaves = [el for el in odds_els if not el.select(self.selectors["odds"])]
        for leaf in leaves:
            raw = leaf.get_text(" ", strip=True)
            parsed = _parse_selection_and_odds(raw)
            if parsed:
                label, odds_value = parsed
            else:
                # Feuille = nombre seul ('2.10') : le libellé viendra des ancêtres.
                try:
                    odds_value = float(raw.replace(",", ".").strip())
                except ValueError:
                    continue
                if not 1.01 <= odds_value <= 101.0:
                    continue
                label = ""
            meta: dict[str, str] = {}
            container: Any = None
            market_label = ""
            label_fallback = ""
            for anc in leaf.parents:
                if not hasattr(anc, "attrs"):
                    break
                if getattr(anc, "name", None) in ("[document]", "html", "body", None):
                    break
                attrs = anc.attrs or {}
                for key, val in attrs.items():
                    k = str(key).lower()
                    if k.startswith("data-") and k not in meta:
                        meta[k] = " ".join(map(str, val)) if isinstance(val, list) else str(val)
                href = attrs.get("href")
                if href and "data-match-id" not in meta:
                    m_href = re.search(r"mms(\d{6,})", str(href))
                    if m_href:
                        meta["data-match-id"] = m_href.group(1)
                if container is None and any(k in meta for k in _EVENT_ID_ATTRS):
                    container = anc
                if not market_label:
                    tokens = normalize_name(
                        " ".join((anc.get("class") or []) + [str(anc.name or "")])
                    )
                    if "market" in tokens:
                        for child in anc.find_all(True, recursive=False) or []:
                            txt = child.get_text(" ", strip=True)
                            if txt and len(txt) <= 40 and not _parse_selection_and_odds(txt):
                                market_label = txt
                                break
                if not label and not meta.get("data-selection") and not label_fallback:
                    txt = anc.get_text(" ", strip=True)
                    if txt and len(txt) > len(raw):
                        label_fallback = " ".join(txt.replace(raw, " ").split())[:120]
            event_id = next((meta[k] for k in _EVENT_ID_ATTRS if meta.get(k)), None)
            if not event_id:
                continue  # sans identité d'événement fiable : exclusion, jamais deviné
            start = next((meta[k] for k in _START_ATTRS if meta.get(k)), "")
            if not start and container is not None:
                time_el = container.find("time")
                if time_el is not None and time_el.get("datetime"):
                    start = str(time_el["datetime"])
            if start:
                try:
                    pd.to_datetime(start, utc=True, errors="raise")
                except Exception:
                    start = ""
            sport = meta.get("data-sport") or ""
            if not sport:
                for anc in leaf.parents:
                    if not hasattr(anc, "attrs"):
                        break
                    href = (anc.attrs or {}).get("href")
                    if href:
                        m_sport = re.search(r"/([a-z\-]+?)-s\d", str(href))
                        if m_sport:
                            prefix = m_sport.group(1)
                            sport = "nhl" if "hockey" in prefix else prefix.split("-")[0]
                            break
            market_type = meta.get("data-market-type") or _map_market_label(market_label) or "unknown"
            records.append(
                {
                    "event_id": str(event_id),
                    "sport": sport or "other",
                    "league": meta.get("data-league") or meta.get("data-competition") or "",
                    "start_time_utc": start,
                    "market_type": market_type,
                    "selection": meta.get("data-selection") or label or label_fallback or "",
                    "player_name": meta.get("data-player") or "",
                    "line": meta.get("data-line") or "",
                    "odds_decimal": odds_value,
                    "scraped_at_utc": now,
                }
            )
        return records


def generate_dry_run_markets() -> pd.DataFrame:
    """Fixtures Betclic : marchés NHL, foot et autres (avec cas UNMATCHED)."""
    now = datetime.now(timezone.utc).isoformat()
    t0 = datetime.now(timezone.utc)
    raw = [
        # NHL pointeurs — appariables
        ("E1", "nhl", "NHL", "player_points", "Over 0.5 Points", "Connor McDavid", "0.5", 1.62),
        ("E1", "nhl", "NHL", "player_goals", "Over 0.5 Goals", "Connor McDavid", "0.5", 2.40),
        ("E2", "nhl", "NHL", "player_points", "Over 0.5 Points", "Auston Matthews", "0.5", 1.75),
        # Cas non appariable volontaire (nom inconnu / faute de frappe lourde) -> UNMATCHED
        ("E3", "nhl", "NHL", "player_points", "Over 0.5 Points", "ZZZ Unknown Player", "0.5", 1.90),
        # Football 1X2 marché complet
        ("F1", "football", "Ligue 1", "1x2", "Home", "", "", 2.10),
        ("F1", "football", "Ligue 1", "1x2", "Draw", "", "", 3.40),
        ("F1", "football", "Ligue 1", "1x2", "Away", "", "", 3.60),
        ("F1", "football", "Ligue 1", "over_under", "Over 2.5", "", "2.5", 1.95),
        ("F1", "football", "Ligue 1", "btts", "Yes", "", "", 1.83),
        # Couverture secondaire (#3)
        ("O1", "basket", "NBA", "1x2", "Home", "", "", 1.55),
    ]
    records = [
        {
            "event_id": eid, "sport": sport, "league": league,
            "start_time_utc": (t0 + timedelta_hours(idx)).isoformat(),
            "market_type": mt, "selection": sel, "player_name": player,
            "line": line, "odds_decimal": odds, "scraped_at_utc": now,
        }
        for idx, (eid, sport, league, mt, sel, player, line, odds) in enumerate(raw)
    ]
    return normalize_market_records(records)


def timedelta_hours(h: int):
    from datetime import timedelta

    return timedelta(hours=h + 1)


def LOG_SCRAPE(message: str) -> None:
    """Log simple pour le fallback de scraping."""
    print(f"[betclic] {message}")


MATCH_LEVEL_MARKETS = {"1x2", "double_chance", "over_under", "btts"}


def apply_matching(
    markets: pd.DataFrame,
    reference_names: list[str] | dict[str, list[str]] | None = None,
    min_confidence: float = 0.90,
) -> pd.DataFrame:
    """Ajoute ``match_status`` (MATCHED/UNMATCHED), ``matched_name``, ``match_confidence``.

    Règles :
    - Marché joueur (``player_name`` renseigné) : appariement fuzzy contre
      ``reference_names`` (liste globale ou dict ``sport -> liste``). Sous le
      seuil ou sans référence pour ce sport -> ``UNMATCHED``.
    - Marché événement football (1X2 / Double Chance / Over-Under / BTTS) :
      statut ``MATCHED`` au niveau du marché ; l'appariement ``event_id`` ↔
      base de matchs est vérifié en aval avant mise.
    - Tout autre cas (marché joueur sans nom, sport secondaire sans référence)
      -> ``UNMATCHED`` : on exclut, on ne devine jamais.
    """
    out = markets.copy()
    statuses, matched, confidences = [], [], []
    for row in out.itertuples(index=False):
        player = str(row.player_name or "").strip()
        if player:
            if reference_names is None:
                candidates: list[str] = []
            elif isinstance(reference_names, dict):
                candidates = reference_names.get(row.sport, [])
            else:
                candidates = reference_names
            name, score = match_entity(player, candidates, min_confidence=min_confidence)
            matched.append(name or "")
            confidences.append(score)
            statuses.append("MATCHED" if name is not None else "UNMATCHED")
        elif row.sport == "football" and row.market_type in MATCH_LEVEL_MARKETS:
            matched.append("")
            confidences.append(1.0)
            statuses.append("MATCHED")
        else:
            matched.append("")
            confidences.append(0.0)
            statuses.append("UNMATCHED")
    out["matched_name"] = matched
    out["match_confidence"] = confidences
    out["match_status"] = statuses
    return out


def generate_dry_run_references() -> dict[str, list[str]]:
    """Référentiel minimal des joueurs connus pour la fixture offline."""
    return {
        "nhl": [
            "Connor McDavid", "Auston Matthews", "Leon Draisaitl",
            "Nathan MacKinnon", "Artemi Panarin", "Steven Stamkos",
        ],
        "football": [],
    }


def run_ingest(
    cfg: dict,
    dry_run: bool = False,
    manual_file: str | Path | None = None,
    page_path: str = "/",
    reference_names: dict[str, list[str]] | list[str] | None = None,
) -> dict[str, Any]:
    """Point d'entrée CLI : marchés Betclic normalisés + log des non-appariés."""
    bc = cfg.get("betclic", {})
    out_dir = Path(cfg["paths"].get("raw_betclic_dir", "./cache/betclic"))
    min_conf = bc.get("matching", {}).get("min_confidence", 0.90)

    if dry_run:
        markets = generate_dry_run_markets()
        reference_names = reference_names or generate_dry_run_references()
        source = "dry-run-fixture"
    elif manual_file or bc.get("manual_file"):
        records = import_manual_file(manual_file or bc["manual_file"])
        markets = normalize_market_records(records)
        source = "manual-import"
    else:
        http = cfg.get("http", {})
        scraper = BetclicPublicScraper(
            base_url=bc.get("base_url", "https://www.betclic.fr"),
            timeout=http.get("timeout_seconds", 15.0),
            rate_limit_per_sec=http.get("betclic_rate_limit_per_sec", 1.0),
            user_agent=http.get("user_agent", "QuantResearchBot/0.1"),
        )
        # 1) Requête HTTP simple (peut suffire si le DOM est statique)
        html = scraper.fetch_page(page_path)
        records = scraper.parse_markets(html)
        source = "public-scrape"
        # 2) Fallback navigateur (site JS/SPA) : Playwright rend le HTML complet
        if not records:
            LOG_SCRAPE("HTTP simple sans marchés : nouveau essai via navigateur (Playwright)…")
            html_dynamic = scraper.fetch_page_dynamic(page_path)
            records = scraper.parse_markets(html_dynamic)
            source = "public-scrape-dynamic"
        if not records:
            raise ScraperBlockedError(
                "Aucun marché extrait (DOM modifié ou protections). Deux options : "
                "(a) utiliser le modèle manuel — copier data/manual_betclic/template.csv vers "
                "data/manual_betclic/export.csv, y coller de VRAIES cotes, puis relancer avec "
                "--manual-file data/manual_betclic/export.csv ; "
                "(b) vérifier l'installation Playwright : python -m playwright install chromium."
            )
        markets = normalize_market_records(records)

    matched = apply_matching(markets, reference_names=reference_names, min_confidence=min_conf)
    date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    files = save_dataset(matched, out_dir, f"betclic_markets_{date_str}")
    unmatched = matched[matched["match_status"] == "UNMATCHED"]
    if bc.get("matching", {}).get("log_unmatched", True) and not unmatched.empty:
        log_path = out_dir / f"unmatched_{date_str}.csv"
        unmatched.to_csv(log_path, index=False)
        files.append(log_path)
    return {
        "sport": "betclic",
        "source": source,
        "markets": len(matched),
        "matched": int((matched["match_status"] == "MATCHED").sum()),
        "unmatched": len(unmatched),
        "files": [str(p) for p in files],
    }
