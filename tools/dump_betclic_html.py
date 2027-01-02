#!/usr/bin/env python3
"""Diagnostic DOM Betclic : sauvegarde le HTML rendu et liste les sélecteurs prometteurs.

But : identifier en une exécution quels sélecteurs CSS / attributs le site
utilise réellement, afin d'adapter ``DEFAULT_SELECTORS`` dans
``src/ingestion/betclic_scraper.py`` sans manipuler des méga-octets de HTML.

Usage (Windows) :
    .\\.venv\\Scripts\\python tools/dump_betclic_html.py
    .\\.venv\\Scripts\\python tools/dump_betclic_html.py --path /un-autre-page

Sorties : reports/betclic_home.html (+ _dynamic.html) et un résumé console
court à copier-coller dans la conversation.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.ingestion.betclic_scraper import (  # noqa: E402
    DEFAULT_SELECTORS,
    BetclicPublicScraper,
    LOG_SCRAPE,
)

PROBES = [
    "[data-testid='odds']",
    "[data-testid*='odd']",
    "[class*='odd']",
    "[class*='Odds']",
    "[class*='price']",
    "[data-testid*='price']",
    "[class*='quote']",
    "[data-testid*='event']",
    "[data-testid*='card']",
    "[class*='card']",
    "[class*='bet']",
    "[class*='Bet']",
    "[class*='outcome']",
    "[class*='selection']",
    "[class*='market']",
    "[class*='Event']",
]

KEYWORDS = ("odd", "price", "quote", "card", "bet", "outcome", "selection", "market", "event")

SUGGESTED_PATHS = [
    "/", "/hockey-glace-s3", "/basketball-s4", "/football-s1",
]


def describe_tag(el) -> str:
    cls = ".".join(el.get("class") or [])
    return f"{el.name}{'.' + cls if cls else ''}"


def ancestry_report(soup, limit: int = 6) -> None:
    """Pour les premières cotes trouvées : chaîne d'ancêtres + attributs data-*."""
    odds_els = []
    for probe in ("[data-testid='odds']", "[class*='odd']", "[class*='Odds']"):
        odds_els = soup.select(probe)
        if odds_els:
            print(f"\n=== ASCENDANCE DES COTES (sonde {probe}, {len(odds_els)} éléments) ===")
            break
    if not odds_els:
        print("\n=== ASCENDANCE : aucun élément de cote trouvé ===")
        return
    for el in odds_els[:limit]:
        chain = []
        attrs_found: dict[str, str] = {}
        for anc in el.parents:
            if not hasattr(anc, "attrs") or anc.name in ("[document]", "html"):
                continue
            chain.append(describe_tag(anc))
            for key, val in (anc.attrs or {}).items():
                k = str(key).lower()
                if k.startswith("data-") and k not in attrs_found:
                    attrs_found[k] = (
                        " ".join(map(str, val)) if isinstance(val, list) else str(val)
                    )[:60]
        chain_str = " > ".join(reversed(chain[:5]))
        print(f"  cote {el.get_text(' ', strip=True)!r:12s} : {chain_str[:130]}")
        for k, v in list(attrs_found.items())[:8]:
            print(f"      {k} = {v}")
    print()


def next_data_report(soup, html: str, out_dir) -> None:
    """Cherche le JSON embarqué (état Next.js/Nuxt) : la source la plus fiable.

    Sauvegarde chaque <script> contenant des cotes dans reports/ et affiche
    ses clés top-level — même non parsable (wrapper JS), les 200 premiers
    caractères révèlent sa forme et guident un extracteur dédié.
    """
    print("=== JSON EMBARQUÉ ===")
    tag = soup.find("script", id="__NEXT_DATA__")
    if tag is not None:
        print("  __NEXT_DATA__ PRÉSENT (Next.js)")
    saved = 0
    for i, script in enumerate(soup.find_all("script")):
        content = script.string or ""
        if len(content) < 500 or '"odds"' not in content:
            continue
        label = script.get("id") or script.get("type") or f"script#{i}"
        data = None
        try:
            data = json.loads(content)
        except Exception:
            start = content.find("{")
            if start >= 0:
                try:
                    data, _ = json.JSONDecoder().raw_decode(content[start:])
                except Exception:
                    data = None
        if data is not None:
            path = out_dir / f"betclic_state_{saved}.json"
            path.write_text(json.dumps(data, ensure_ascii=False)[:8_000_000], encoding="utf-8")
            keys = sorted(data.keys())[:15] if isinstance(data, dict) else type(data).__name__
            print(f"  [{label}] parsé ({len(content)} car.) -> {path.name}")
            print(f"      clés top-level : {keys}")
            saved += 1
        else:
            print(f"  [{label}] contient des cotes mais non parsable ({len(content)} car.)")
            print(f"      début : {content[:200]!r}")
    if saved == 0 and tag is None:
        import re

        n_odds = len(re.findall(r'"odds"\s*:', html))
        print(f"  aucun <script> JSON parsable | occurrences de \"odds\" dans le HTML : {n_odds}")
    print()


def analyze(html: str, label: str, out_dir=None) -> None:
    """Affiche un résumé compact des sélecteurs candidats pour ce HTML."""
    try:
        from bs4 import BeautifulSoup
    except ImportError:
        print("beautifulsoup4 manquant")
        return
    soup = BeautifulSoup(html, "html.parser")

    testids = Counter()
    classes = Counter()
    for el in soup.find_all(attrs={"data-testid": True}):
        testids[str(el.get("data-testid"))] += 1
    for el in soup.find_all(class_=True):
        for cls in el.get("class") or []:
            low = cls.lower()
            if any(k in low for k in KEYWORDS):
                classes[cls] += 1

    print(f"\n=== {label} : {len(html)} caractères ===")
    print(f"data-testid distincts : {len(testids)} | classes candidates : {len(classes)}")
    print("-- Top 20 data-testid --")
    for value, count in testids.most_common(20):
        print(f"  {value!r:45s} x{count}")
    print("-- Top 20 classes (contenant odd/price/quote/card/bet/outcome/selection/market/event) --")
    for value, count in classes.most_common(20):
        print(f"  {value!r:45s} x{count}")
    print("-- Nombre d'éléments par sélecteur candidat --")
    for probe in PROBES:
        try:
            n = len(soup.select(probe))
        except Exception:  # noqa: BLE001 - diagnostic
            n = -1
        mark = " <-- " + ("CANDIDAT" if n > 20 else "") if n > 0 else ""
        print(f"  {probe:38s} -> {n}{mark}")
    current = {k: len(soup.select(v)) for k, v in DEFAULT_SELECTORS.items()}
    print(f"Sélecteurs actuels (DEFAULT_SELECTORS) : {current}")
    ancestry_report(soup)
    next_data_report(soup, html, out_dir)
    # Aperçu des valeurs de cotes pour vérifier qu'elles sont bien numériques
    odds_texts = []
    for probe in ("[class*='odd']", "[class*='Odds']", "[data-testid*='odd']"):
        odds_texts = [el.get_text(" ", strip=True) for el in soup.select(probe)][:10]
        if odds_texts:
            break
    print(f"Échantillon de textes de cotes : {odds_texts}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--path", default="/", help="chemin de la page Betclic (ex: /nba)")
    args = parser.parse_args()

    out_dir = ROOT / "reports"
    out_dir.mkdir(exist_ok=True)
    scraper = BetclicPublicScraper()

    # 1) HTTP simple
    try:
        static_html = scraper.fetch_page(args.path)
        (out_dir / "betclic_home.html").write_text(static_html, encoding="utf-8")
        print(f"[1/2] HTTP simple : {len(static_html)} caractères -> reports/betclic_home.html")
        analyze(static_html, "HTML statique (HTTP simple)", out_dir)
    except Exception as exc:  # noqa: BLE001 - diagnostic
        print(f"[1/2] HTTP simple indisponible : {type(exc).__name__}: {exc}")
        static_html = ""

    # 2) Rendu navigateur
    try:
        dynamic_html = scraper.fetch_page_dynamic(args.path)
        (out_dir / "betclic_home_dynamic.html").write_text(dynamic_html, encoding="utf-8")
        print(f"[2/2] Playwright : {len(dynamic_html)} caractères -> reports/betclic_home_dynamic.html")
        analyze(dynamic_html, "HTML rendu (Playwright)", out_dir)
    except Exception as exc:  # noqa: BLE001 - diagnostic
        print(f"[2/2] Playwright indisponible : {type(exc).__name__}: {exc}")
        dynamic_html = ""

    if not static_html and not dynamic_html:
        LOG_SCRAPE("Rien à analyser : vérifier la connexion ou le chemin --path.")
        return 1
    print(
        "\n=> Copie-colle le résumé ci-dessus (Top 20 + compteurs + ASCENDANCE + JSON) "
        "dans la conversation."
    )
    print("=> Pages sportives à essayer si la page d'accueil est un portail :")
    for p in SUGGESTED_PATHS[1:]:
        print(f"     .\\.venv\\Scripts\\python tools/dump_betclic_html.py --path {p}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
