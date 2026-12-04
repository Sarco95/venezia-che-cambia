"""Genera data/manifests/sources.json e la tabella di SOURCES.md dal registro delle fonti."""

from __future__ import annotations

import json

from config import MANIFESTS, ROOT
from sources import FONTI

STATI = {
    True: "acquisita e validata",
    False: "consultabile ma non redistribuibile",
}


def main() -> int:
    reg_path = MANIFESTS / "downloads.json"
    reg = json.loads(reg_path.read_text()) if reg_path.exists() else {}
    voci = []
    for f in FONTI:
        files = {k.split("/", 1)[1]: v for k, v in reg.items() if k.startswith(f["id"] + "/")}
        voci.append({**{k: v for k, v in f.items() if k != "stato_forzato"},
                     "stato": f.get("stato_forzato") or STATI[f["redistribuibile"]],
                     "file": files})
    MANIFESTS.mkdir(parents=True, exist_ok=True)
    (MANIFESTS / "sources.json").write_text(json.dumps(voci, indent=1, ensure_ascii=False))
    righe = ["| ID | Fonte | Ente | Licenza | Periodo | Redistribuibile | Stato |", "|---|---|---|---|---|---|---|"]
    for v in voci:
        righe.append(f"| `{v['id']}` | [{v['nome']}]({v['url_pagina']}) | {v['ente']} | {v['licenza']} | "
                     f"{v.get('periodo', '')} | {'sì' if v['redistribuibile'] else 'no'} | {v['stato']} |")
    tabella = "\n".join(righe)
    src = ROOT / "SOURCES.md"
    testo = src.read_text()
    inizio, fine = "<!-- tabella:inizio -->", "<!-- tabella:fine -->"
    if inizio in testo and fine in testo:
        testo = testo.split(inizio)[0] + inizio + "\n" + tabella + "\n" + fine + testo.split(fine)[1]
        src.write_text(testo)
    print(f"{len(voci)} fonti nel catalogo")
    return 0
