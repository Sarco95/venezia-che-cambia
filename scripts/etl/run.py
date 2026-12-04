#!/usr/bin/env python3
"""Punto d'ingresso della pipeline dati.

    python3 scripts/etl/run.py download     # scarica i file (riprende, verifica, checksum)
    python3 scripts/etl/run.py inventory    # descrive il contenuto reale dei file
    python3 scripts/etl/run.py process      # produce gli artefatti in data/staging
    python3 scripts/etl/run.py validate     # controlli di qualità su data/staging
    python3 scripts/etl/run.py publish      # sostituzione atomica di public/data (con backup)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from config import MANIFESTS, VALIDATION  # noqa: E402


def cmd_download(argv: list[str]) -> int:
    from datasets import DOWNLOADS
    from download import DownloadError, fetch

    solo = set(argv)
    esiti = []
    for source_id, url, filename, fmt in DOWNLOADS:
        if solo and source_id not in solo:
            continue
        try:
            r = fetch(source_id, url, filename, fmt)
            esiti.append({"fonte": source_id, "file": filename, "esito": "ok", "bytes": r.size,
                          "sha256": r.sha256, "cache": r.from_cache})
            print(f"ok   {source_id:28} {filename} ({r.size:,} B){' [cache]' if r.from_cache else ''}", flush=True)
        except DownloadError as e:
            esiti.append({"fonte": source_id, "file": filename, "esito": "errore", "errore": str(e)})
            print(f"ERR  {source_id:28} {filename}: {e}", flush=True)
    VALIDATION.mkdir(parents=True, exist_ok=True)
    (VALIDATION / "download-report.json").write_text(json.dumps(esiti, indent=1, ensure_ascii=False))
    errori = [e for e in esiti if e["esito"] != "ok"]
    print(f"\n{len(esiti) - len(errori)} file acquisiti, {len(errori)} errori")
    return 0  # gli errori sono registrati: le fonti mancanti restano disattivate nel sito


def cmd_inventory(_: list[str]) -> int:
    import inventory

    return inventory.main()


def cmd_process(argv: list[str]) -> int:
    import process

    return process.main(argv)


def cmd_validate(_: list[str]) -> int:
    import validate

    return validate.main()


def cmd_publish(_: list[str]) -> int:
    import publish

    return publish.main()


def cmd_sources(_: list[str]) -> int:
    import catalog

    return catalog.main()


COMANDI = {
    "download": cmd_download,
    "inventory": cmd_inventory,
    "process": cmd_process,
    "validate": cmd_validate,
    "publish": cmd_publish,
    "sources": cmd_sources,
}

if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in COMANDI:
        print(__doc__)
        sys.exit(2)
    MANIFESTS.mkdir(parents=True, exist_ok=True)
    sys.exit(COMANDI[sys.argv[1]](sys.argv[2:]))
