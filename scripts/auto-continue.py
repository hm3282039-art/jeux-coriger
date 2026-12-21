#!/usr/bin/env python3
"""
Amelioration continue du jeu — boucle automatique.

Tourne en continu (sans s'arreter) tant que le fichier STOP n'existe pas
a la racine du repo :

    python3 scripts/auto-continue.py [--interval 30] [--once]

A chaque iteration :
  1. Verifie que demo.html existe et que son JavaScript est syntaxiquement
     valide (node --check si node est disponible).
  2. Compte les assets (sprites) presents dans assets/.
  3. Lit AMELIORATIONS.md et prend la premiere tache non cochee (- [ ]).
  4. Ecrit NEXT-TASK.md : la tache a implementer a la prochaine salve.
  5. Ajoute une ligne horodatee dans AUTO-LOG.md (journal, 120 lignes max).

Pour arreter la boucle : creer le fichier STOP a la racine
    touch STOP
ou lancer :  python3 scripts/auto-continue.py --stop
La boucle s'arrete proprement a l'iteration suivante.

Usage par l'agent (a chaque session) :
  - Lire NEXT-TASK.md puis AMELIORATIONS.md
  - Implementer la tache, tester (syntaxe JS + HTTP 200), committer
  - Cocher la tache dans AMELIORATIONS.md
  - Le script enchaine automatiquement sur la suivante. Jamais d'arret.
"""

import argparse
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STOP_FILE = ROOT / "STOP"
LOG_FILE = ROOT / "AUTO-LOG.md"
NEXT_FILE = ROOT / "NEXT-TASK.md"
ROADMAP = ROOT / "AMELIORATIONS.md"
DEMO = ROOT / "demo.html"
ASSETS = ROOT / "assets"
LOG_HEADER = "# 📋 Journal d'amélioration continue\n\n"


def now_str() -> str:
    return datetime.now().strftime("%H:%M:%S")


def check_demo() -> str:
    if not DEMO.exists():
        return "demo.html INTROUVABLE"
    size_kb = DEMO.stat().st_size // 1024
    html = DEMO.read_text(encoding="utf-8", errors="ignore")
    m = re.search(r"<script>(.*?)</script>", html, re.S)
    if not m:
        return f"demo.html {size_kb} Ko — aucun script trouve"
    tmp = ROOT / ".auto-check.js"
    try:
        tmp.write_text(m.group(1), encoding="utf-8")
        node = shutil.which("node")
        if node:
            r = subprocess.run([node, "--check", str(tmp)],
                                 capture_output=True, text=True, timeout=15)
            js_ok = "JS OK" if r.returncode == 0 else "JS ERREUR: " + (r.stderr.strip().splitlines() or ["?"])[0]
        else:
            js_ok = "JS non verifie (node absent)"
    except Exception as e:  # jamais planter la boucle
        js_ok = f"JS verif impossible ({e})"
    finally:
        tmp.unlink(missing_ok=True)
    return f"demo.html {size_kb} Ko — {js_ok}"


def check_assets() -> str:
    if not ASSETS.exists():
        return "assets/ absent"
    files = [p for p in ASSETS.rglob("*") if p.is_file()]
    pngs = [p for p in files if p.suffix.lower() == ".png"]
    return f"{len(files)} fichiers, {len(pngs)} sprites PNG dans assets/"


def next_task() -> str:
    if not ROADMAP.exists():
        return "Creer AMELIORATIONS.md avec la roadmap."
    for line in ROADMAP.read_text(encoding="utf-8", errors="ignore").splitlines():
        stripped = line.strip()
        m = re.match(r"(?:-|\d+\.)\s*\[ \]\s*(.*)", stripped)
        if m:
            return m.group(1).strip()
    return "Roadmap terminee : ajouter de nouvelles idees dans AMELIORATIONS.md."


def append_log(line: str) -> None:
    if LOG_FILE.exists():
        lines = LOG_FILE.read_text(encoding="utf-8", errors="ignore").splitlines()
    else:
        lines = LOG_HEADER.rstrip("\n").splitlines()
    lines.append(line)
    # garder l'en-tete + les 120 dernieres entrees
    body = [l for l in lines if l.strip()]
    fixed = [LOG_HEADER.rstrip("\n")] + [l for l in body if not l.startswith("# ")]
    LOG_FILE.write_text("\n".join(fixed[-121:]) + "\n", encoding="utf-8")


def write_next_file(task: str, checks: list) -> None:
    content = f"""# ▶️ Prochaine tache (generee par scripts/auto-continue.py)

- Mis a jour : {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}
- Tache : {task}

## Instructions pour l'agent (session suivante)

1. Implementer la tache ci-dessus (voir AMELIORATIONS.md pour le contexte).
2. Tester : `node --check` sur le JS extrait de demo.html + assets en HTTP 200.
3. Cocher la tache dans AMELIORATIONS.md, bumper la version dans demo.html.
4. Commit + push sur la branche de session.
5. Ne pas s'arreter en demandant quoi faire : le script enchaine.

## Etat verifie automatiquement

{chr(10).join('- ' + c for c in checks)}
"""
    NEXT_FILE.write_text(content, encoding="utf-8")


def iteration() -> bool:
    """Un passage de boucle. Retourne False si on doit s'arreter (STOP)."""
    if STOP_FILE.exists():
        msg = f"- {now_str()} 🛑 Fichier STOP detecte — arret propre de l'amelioration continue."
        append_log(msg)
        print(msg, flush=True)
        return False
    checks = [check_demo(), check_assets()]
    task = next_task()
    write_next_file(task, checks)
    msg = f"- {now_str()} ✅ {checks[0]} • {checks[1]} • suivante : {task[:70]}"
    append_log(msg)
    print(msg, flush=True)
    return True


def main() -> int:
    ap = argparse.ArgumentParser(description="Amelioration continue automatique du jeu")
    ap.add_argument("--interval", type=int, default=30, help="secondes entre chaque iteration (defaut 30)")
    ap.add_argument("--once", action="store_true", help="un seul passage puis sortie")
    ap.add_argument("--stop", action="store_true", help="creer le fichier STOP pour arreter la boucle")
    args = ap.parse_args()

    if args.stop:
        STOP_FILE.touch(exist_ok=True)
        print(f"🛑 STOP cree : {STOP_FILE} — la boucle s'arretera au prochain passage.")
        return 0

    print(f"🚀 Amelioration continue demarree (intervalle {args.interval}s). "
          f"Arret : creer le fichier STOP ou lancer --stop.", flush=True)
    while True:
        if not iteration():
            break
        if args.once:
            break
        time.sleep(max(1, args.interval))
    return 0


if __name__ == "__main__":
    sys.exit(main())
