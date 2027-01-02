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


def analyze(html: str, label: str) -> None:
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
        analyze(static_html, "HTML statique (HTTP simple)")
    except Exception as exc:  # noqa: BLE001 - diagnostic
        print(f"[1/2] HTTP simple indisponible : {type(exc).__name__}: {exc}")
        static_html = ""

    # 2) Rendu navigateur
    try:
        dynamic_html = scraper.fetch_page_dynamic(args.path)
        (out_dir / "betclic_home_dynamic.html").write_text(dynamic_html, encoding="utf-8")
        print(f"[2/2] Playwright : {len(dynamic_html)} caractères -> reports/betclic_home_dynamic.html")
        analyze(dynamic_html, "HTML rendu (Playwright)")
    except Exception as exc:  # noqa: BLE001 - diagnostic
        print(f"[2/2] Playwright indisponible : {type(exc).__name__}: {exc}")
        dynamic_html = ""

    if not static_html and not dynamic_html:
        LOG_SCRAPE("Rien à analyser : vérifier la connexion ou le chemin --path.")
        return 1
    print(
        "\n=> Copie-colle le résumé ci-dessus (les listes Top 20 + compteurs) dans la conversation."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
