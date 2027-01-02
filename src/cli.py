#!/usr/bin/env python3
"""CLI du pipeline : ingest | features | train | predict | backtest | run-daily.

Usage :
    python -m src.cli ingest --dry-run
    python -m src.cli --config config/settings.yaml --log-level INFO ingest --sport nhl
"""

from __future__ import annotations

import argparse
import json
import logging
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import yaml
from dotenv import load_dotenv

from src.features import football_features, nhl_skaters
from src.ingestion import betclic_scraper, football_data, nhl_api

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG = ROOT / "config" / "settings.yaml"

LOG = logging.getLogger("quant")


def load_settings(path: str | Path = DEFAULT_CONFIG) -> dict[str, Any]:
    """Charge config/settings.yaml + variables .env (le .env n'est jamais versionné)."""
    load_dotenv(ROOT / ".env", override=False)
    cfg = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    if not isinstance(cfg, dict):
        raise ValueError("Fichier de configuration invalide")
    if os.getenv("BETCLIC_MANUAL_FILE"):
        cfg.setdefault("betclic", {})["manual_file"] = os.environ["BETCLIC_MANUAL_FILE"]
    if os.getenv("VIRTUAL_BANKROLL"):
        cfg.setdefault("decision", {})["bankroll"] = float(os.environ["VIRTUAL_BANKROLL"])
    if os.getenv("CACHE_DIR"):
        base = os.environ["CACHE_DIR"]
        for k in ("cache_dir", "raw_nhl_dir", "raw_football_dir", "raw_betclic_dir"):
            cfg["paths"][k] = base if k == "cache_dir" else str(Path(base) / k.split("_")[-1])
    return cfg


def cmd_ingest(args: argparse.Namespace, cfg: dict[str, Any]) -> int:
    sports = ["nhl", "football", "betclic"] if args.sport == "all" else [args.sport]
    results = []
    for sport in sports:
        if sport == "nhl":
            res = nhl_api.run_ingest(
                cfg, dry_run=args.dry_run, start_date=args.start_date,
                end_date=args.end_date, max_games=args.max_games,
            )
        elif sport == "football":
            res = football_data.run_ingest(
                cfg, dry_run=args.dry_run, competition=args.competition, season=args.season,
            )
        elif sport == "betclic":
            try:
                res = betclic_scraper.run_ingest(cfg, dry_run=args.dry_run, manual_file=args.manual_file)
            except betclic_scraper.ScraperBlockedError as exc:
                LOG.error("Betclic : %s", exc)
                return 2
        else:
            raise ValueError(f"Sport inconnu : {sport}")
        results.append(res)
        LOG.info("Ingestion %s : %s", sport, json.dumps(res, ensure_ascii=False))
    if args.json:
        print(json.dumps(results, ensure_ascii=False, indent=2))
    else:
        for r in results:
            print(f"[ingest] {r['sport']} ({r.get('mode', r.get('source'))}) -> {r}")
    return 0


def cmd_features(args: argparse.Namespace, cfg: dict[str, Any]) -> int:
    sports = ["nhl", "football"] if args.sport == "all" else [args.sport]
    results = []
    for sport in sports:
        if sport == "nhl":
            res = nhl_skaters.run_features(cfg, dry_run=args.dry_run, max_games=args.max_games)
        elif sport == "football":
            res = football_features.run_features(cfg, dry_run=args.dry_run)
        else:
            raise ValueError(f"Sport inconnu pour features : {sport}")
        results.append(res)
        LOG.info("Features %s : %s", sport, json.dumps(res, ensure_ascii=False))
    if args.json:
        print(json.dumps(results, ensure_ascii=False, indent=2))
    else:
        for r in results:
            print(
                f"[features] {r['sport']} : rows={r['rows']} "
                f"model_ready={r['model_ready_rows']} features={r['features']}"
            )
    return 0


def cmd_train(args: argparse.Namespace, cfg: dict[str, Any]) -> int:
    from src.models.train_ensemble import run_train

    res = run_train(cfg, dry_run=args.dry_run)
    targets = res.get("targets", {})
    if args.json:
        print(json.dumps(res, ensure_ascii=False, indent=2, default=str))
    else:
        for name, m in targets.items():
            if "error" in m:
                print(f"[train] {name} : ERREUR ({m['error']})")
            else:
                print(
                    f"[train] {name} : rows={m['rows']} features={m['features']} "
                    f"log_loss={m.get('test_log_loss', float('nan')):.4f} "
                    f"brier={m.get('test_brier_score', float('nan')):.4f} "
                    f"ece={m.get('test_ece', float('nan')):.4f} -> {m['model_file']}"
                )
        print(f"[train] résumé : {res.get('summary_file')}")
    return 0


def cmd_backtest(args: argparse.Namespace, cfg: dict[str, Any]) -> int:
    from src.backtest.walk_forward import run_backtest

    res = run_backtest(cfg, dry_run=args.dry_run)
    if args.json:
        print(json.dumps(res["results"], ensure_ascii=False, indent=2, default=str))
    else:
        print(res["report"])
        print(f"[backtest] rapport : {res['report_file']}")
    return 0


def cmd_predict(args: argparse.Namespace, cfg: dict[str, Any]) -> int:
    from src.models.predict_value import run_predict

    res = run_predict(cfg, date=args.date, dry_run=args.dry_run)
    LOG.info("Prédictions : %s", json.dumps(res, ensure_ascii=False))
    if args.json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        print(
            f"[predict] {res['rows']} lignes | matched={res['matched']} "
            f"unmatched={res['unmatched']} value_bets={res['value_bets']} "
            f"stake={res['total_stake']:.2f} -> {res['file']}"
        )
        print(f"[predict] {res['disclaimer']}")
    return 0


def cmd_run_daily(args: argparse.Namespace, cfg: dict[str, Any]) -> int:
    """Pipeline complet du jour : ingest -> features -> predict (+ backtest si --with-backtest)."""
    from src.models.predict_value import run_predict

    ns = argparse.Namespace(
        sport="all", dry_run=args.dry_run, start_date="2024-10-01", end_date="2025-04-15",
        max_games=None, competition="PL", season=None, manual_file=None, json=False,
    )
    ingest_rc = cmd_ingest(ns, cfg)
    if ingest_rc != 0:
        return ingest_rc
    feat_ns = argparse.Namespace(sport="all", dry_run=args.dry_run, max_games=None, json=False)
    feat_rc = cmd_features(feat_ns, cfg)
    if feat_rc != 0:
        return feat_rc
    if getattr(args, "with_backtest", False):
        backtest_rc = cmd_backtest(argparse.Namespace(dry_run=args.dry_run, json=False), cfg)
        if backtest_rc != 0:
            return backtest_rc
    res = run_predict(cfg, date=args.date, dry_run=args.dry_run)
    if args.json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        print(
            f"[run-daily] {res['rows']} lignes | value_bets={res['value_bets']} "
            f"unmatched={res['unmatched']} -> {res['file']}"
        )
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Pipeline quant local NHL / Betclic")
    p.add_argument("--config", default=str(DEFAULT_CONFIG), help="chemin settings.yaml")
    p.add_argument("--log-level", default="INFO", choices=["DEBUG", "INFO", "WARNING", "ERROR"])
    p.add_argument("--json", action="store_true", help="sortie JSON pour les commandes")
    sub = p.add_subparsers(dest="command", required=True)

    ing = sub.add_parser("ingest", help="ingestion NHL / football / Betclic + cache")
    ing.add_argument("--sport", default="all", choices=["all", "nhl", "football", "betclic"])
    ing.add_argument("--dry-run", action="store_true", help="fixtures offline, aucun réseau")
    ing.add_argument("--start-date", default="2024-10-01")
    ing.add_argument("--end-date", default="2025-04-15")
    ing.add_argument("--max-games", type=int, default=None)
    ing.add_argument("--competition", default="PL")
    ing.add_argument("--season", default=None)
    ing.add_argument("--manual-file", default=None, help="fallback Betclic CSV/JSON")
    ing.set_defaults(func=cmd_ingest)

    feat = sub.add_parser("features", help="construction des features rolling sans fuite")
    feat.add_argument("--sport", default="all", choices=["all", "nhl", "football"])
    feat.add_argument("--dry-run", action="store_true")
    feat.add_argument("--max-games", type=int, default=None)
    feat.add_argument("--json", action="store_true")
    feat.set_defaults(func=cmd_features)

    tr = sub.add_parser("train", help="entraînement ensemble calibré (XGB/LGBM/CatBoost)")
    tr.add_argument("--dry-run", action="store_true")
    tr.set_defaults(func=cmd_train)

    bt = sub.add_parser("backtest", help="validation walk-forward + rapport")
    bt.add_argument("--dry-run", action="store_true")
    bt.set_defaults(func=cmd_backtest)

    pr = sub.add_parser("predict", help="probabilités calibrées, EV, Kelly, export")
    pr.add_argument("--dry-run", action="store_true")
    pr.add_argument("--date", default=None, help="date du slate (YYYY-MM-DD)")
    pr.set_defaults(func=cmd_predict)

    rd = sub.add_parser("run-daily", help="pipeline complet du jour")
    rd.add_argument("--dry-run", action="store_true")
    rd.add_argument("--date", default=datetime.now(timezone.utc).strftime("%Y-%m-%d"))
    rd.add_argument("--with-backtest", action="store_true")
    rd.set_defaults(func=cmd_run_daily)

    return p


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    logging.basicConfig(
        level=getattr(logging, args.log_level),
        format="%(asctime)s %(levelname)-7s %(name)s: %(message)s",
    )
    cfg = load_settings(args.config)
    return args.func(args, cfg)


if __name__ == "__main__":
    raise SystemExit(main())
