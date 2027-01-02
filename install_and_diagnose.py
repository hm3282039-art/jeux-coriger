#!/usr/bin/env python3
"""Installation (.venv) et diagnostic local du pipeline.

Vérifie :
- version Python, CPU, RAM, espace disque ;
- disponibilité des bibliothèques ML (xgboost, lightgbm, catboost, scikit-learn, ...) ;
- accès réseau à l'API officielle NHL et aux pages publiques Betclic.

Usage :
    python3 install_and_diagnose.py            # diagnostic seul
    python3 install_and_diagnose.py --install  # crée .venv et installe requirements.txt
"""

from __future__ import annotations

import argparse
import importlib
import os
import platform
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENV = ROOT / ".venv"
REQUIREMENTS = ROOT / "requirements.txt"

CORE_PACKAGES = [
    "numpy",
    "pandas",
    "pyarrow",
    "yaml",
    "dotenv",
    "tqdm",
    "requests",
    "httpx",
    "sklearn",
    "xgboost",
    "lightgbm",
    "catboost",
    "scipy",
    "joblib",
    "bs4",
    "selectolax",
    "pytest",
    "ruff",
]
ML_PACKAGES = ["xgboost", "lightgbm", "catboost", "sklearn"]

CHECKS = [
    ("API NHL (api-web.nhle.com)", "https://api-web.nhle.com/v1/schedule/2026-01-02"),
    ("Secours NHL (statsapi.web.nhl.com)", "https://statsapi.web.nhl.com/api/v1/teams"),
    ("Pages publiques Betclic", "https://www.betclic.fr/"),
]


def _human_bytes(n: float) -> str:
    for unit in ("B", "KiB", "MiB", "GiB", "TiB"):
        if n < 1024:
            return f"{n:.1f} {unit}"
        n /= 1024
    return f"{n:.1f} PiB"


def check_system() -> dict:
    info = {
        "python": sys.version.split()[0],
        "executable": sys.executable,
        "platform": platform.platform(),
        "cpu_count": os.cpu_count() or 1,
    }
    try:
        import psutil  # optionnel

        vm = psutil.virtual_memory()
        du = psutil.disk_usage(str(ROOT))
        info.update(ram_total=vm.total, ram_available=vm.available, disk_free=du.free)
    except ImportError:
        info["ram_total"], info["ram_available"] = _read_ram_native()
        st = shutil.disk_usage(ROOT)
        info["disk_free"] = st.free
    return info


def _read_ram_native() -> tuple[int | None, int | None]:
    """RAM via les mécanismes natifs (Windows ctypes, /proc/meminfo)."""
    if os.name == "nt":
        try:
            import ctypes

            class _MemStatus(ctypes.Structure):
                _fields_ = [
                    ("dwLength", ctypes.c_ulong),
                    ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong),
                    ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong),
                    ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong),
                    ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
                ]

            stat = _MemStatus()
            stat.dwLength = ctypes.sizeof(_MemStatus)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(stat)):
                return int(stat.ullTotalPhys), int(stat.ullAvailPhys)
        except Exception:  # noqa: BLE001 - diagnostic best-effort
            pass
        return None, None
    return _read_meminfo("MemTotal"), _read_meminfo("MemAvailable")


def _read_meminfo(key: str) -> int | None:
    try:
        for line in Path("/proc/meminfo").read_text().splitlines():
            if line.startswith(key + ":"):
                return int(line.split()[1]) * 1024
    except OSError:
        pass
    return None


def check_packages() -> dict[str, str | None]:
    out: dict[str, str | None] = {}
    for name in CORE_PACKAGES:
        try:
            mod = importlib.import_module(name)
            out[name] = getattr(mod, "__version__", "installed")
        except ImportError:
            out[name] = None
    return out


def check_network(timeout: float = 8.0) -> dict[str, dict]:
    import requests

    results: dict[str, dict] = {}
    for label, url in CHECKS:
        t0 = time.monotonic()
        try:
            resp = requests.get(url, timeout=timeout, headers={"User-Agent": "QuantPipelineDiagnostic/0.1"})
            results[label] = {
                "ok": resp.status_code < 400,
                "status": resp.status_code,
                "seconds": round(time.monotonic() - t0, 2),
            }
        except Exception as exc:  # noqa: BLE001 - diagnostic réseau
            results[label] = {
                "ok": False,
                "error": type(exc).__name__,
                "seconds": round(time.monotonic() - t0, 2),
            }
    return results


def install() -> int:
    py = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not py.exists():
        print(f"[setup] création du venv : {VENV}")
        subprocess.run([sys.executable, "-m", "venv", str(VENV)], check=True)
    else:
        print(f"[setup] venv existant : {VENV}")
    cmd = [str(py), "-m", "pip", "install", "--upgrade", "pip"]
    subprocess.run(cmd, check=True)
    cmd = [str(py), "-m", "pip", "install", "-r", str(REQUIREMENTS)]
    subprocess.run(cmd, check=True)
    print("\n[setup] venv prêt. Activez-le avec :")
    print("  source .venv/bin/activate   # Linux/macOS")
    print("  .venv\\Scripts\\activate      # Windows")
    print("Optionnel (scrape HTML dynamique) : playwright install chromium")
    return 0


def diagnose() -> int:
    sys_info = check_system()
    print("=== AUDIT ENVIRONNEMENT ===")
    print(f"Python      : {sys_info['python']} ({sys_info['executable']})")
    print(f"OS          : {sys_info['platform']}")
    print(f"CPU         : {sys_info['cpu_count']} coeur(s)")
    for key, label in (("ram_total", "RAM totale"), ("ram_available", "RAM dispo"),
                       ("disk_free", "Disque libre")):
        val = sys_info.get(key)
        print(f"{label:<12}: {_human_bytes(val) if val is not None else 'N/A'} (projet : {ROOT})")

    print("\n=== BIBLIOTHÈQUES ===")
    pkgs = check_packages()
    for name, version in pkgs.items():
        flag = "OK " if version else "MISSING"
        print(f"  [{flag}] {name:<12} {version or ''}")
    missing_ml = [n for n in ML_PACKAGES if pkgs[n] is None]
    missing_all = [n for n, v in pkgs.items() if v is None]

    print("\n=== RÉSEAU ===")
    net = check_network()
    for label, res in net.items():
        state = "OK" if res["ok"] else "BLOQUÉ/ERREUR"
        detail = res.get("status", res.get("error", ""))
        print(f"  [{state}] {label:<30} {detail} ({res['seconds']}s)")

    print("\n=== SYNTHÈSE ===")
    if missing_all:
        print(f"  Packages manquants : {', '.join(missing_all)}")
        install_hint = "py install_and_diagnose.py --install" if os.name == "nt" else "python3 install_and_diagnose.py --install"
        print(f"  -> lancer : {install_hint}")
    else:
        print("  Tous les packages requis sont disponibles.")
    if not net["API NHL (api-web.nhle.com)"]["ok"] or not net["Pages publiques Betclic"]["ok"]:
        print("  Accès externe restreint : utiliser --dry-run / fixtures locaux pour les tests.")
    print("  Rappel : aucune garantie de profit ; respecter les CGU des opérateurs.")
    # Le diagnostic est informatif : il ne fait pas échouer CI/tests locaux hors-ligne.
    return 0 if not missing_ml else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--install", action="store_true", help="crée .venv et installe requirements.txt")
    args = parser.parse_args()
    if args.install:
        rc = install()
        if rc != 0:
            return rc
        # Relancer le diagnostic avec l'interpréteur du venv pour voir les packages installés
        py = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
        return subprocess.call([str(py), str(Path(__file__).resolve())])
    return diagnose()


if __name__ == "__main__":
    raise SystemExit(main())
