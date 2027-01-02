"""Tests d'intégration hors-ligne : ingestion --dry-run sans réseau."""

import yaml

from src.cli import load_settings
from src.ingestion import betclic_scraper, football_data, nhl_api


def _isolated_cfg(tmp_path):
    cfg = yaml.safe_load(open("config/settings.yaml", encoding="utf-8"))
    for key in ("cache_dir", "data_dir", "reports_dir", "models_dir",
                "raw_nhl_dir", "raw_football_dir", "raw_betclic_dir"):
        cfg["paths"][key] = str(tmp_path / key)
    return cfg


def test_dry_run_nhl_writes_cache(tmp_path):
    res = nhl_api.run_ingest(_isolated_cfg(tmp_path), dry_run=True, max_games=8)
    assert res["games"] == 8
    assert res["skater_rows"] > 0
    assert all(__import__("pathlib").Path(f).exists() for f in res["files"])


def test_dry_run_football_writes_cache(tmp_path):
    res = football_data.run_ingest(_isolated_cfg(tmp_path), dry_run=True)
    assert res["matches"] > 0
    assert all(__import__("pathlib").Path(f).exists() for f in res["files"])


def test_dry_run_betclic_logs_unmatched(tmp_path):
    res = betclic_scraper.run_ingest(_isolated_cfg(tmp_path), dry_run=True)
    assert res["markets"] > 0
    assert res["unmatched"] >= 1
    assert res["matched"] >= 1
    assert any("unmatched" in f for f in res["files"])


def test_load_settings_reads_yaml():
    cfg = load_settings()
    assert cfg["priorities"][0]["sport"] == "nhl"
    assert cfg["priorities"][1]["sport"] == "football"
    assert "market_schema" in cfg["betclic"]
