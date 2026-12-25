"""Controlli di qualità sugli artefatti in data/staging prima della pubblicazione.

Se un controllo fallisce, publish non viene eseguito e public/data resta all'ultima versione valida.
"""

from __future__ import annotations

import json
import sys

from config import PUBLIC_DATA, STAGING, VALIDATION

MAX_FILE = 95 * 1024 * 1024  # sotto il limite di 100 MB per file di GitHub
MAX_TOTALE = 900 * 1024 * 1024


def regressioni(nuovo: dict, radice_nuova, precedente: dict | None, radice_prec) -> list[str]:
    """Il nuovo dataset non può perdere ciò che l'ultimo dataset valido conteneva.

    Un download fallito (fonte irraggiungibile, cache scaduta) fa mancare livelli o indicatori:
    in quel caso la pubblicazione si ferma e resta online l'ultima versione valida.
    """
    if not precedente:
        return []
    errori: list[str] = []
    prima = {l["id"] for l in precedente.get("layers", [])}
    dopo = {l["id"] for l in nuovo.get("layers", [])}
    for mancante in sorted(prima - dopo):
        errori.append(f"regressione: il livello {mancante} era pubblicato e ora manca")
    for chiave in ("indicatori", "territori", "cambiamenti", "griglia_ghsl"):
        if precedente.get(chiave) and not nuovo.get(chiave):
            errori.append(f"regressione: {chiave} era pubblicato e ora manca")
    if precedente.get("indicatori") and nuovo.get("indicatori"):
        try:
            a = json.loads((radice_prec / precedente["indicatori"]).read_text())
            b = json.loads((radice_nuova / nuovo["indicatori"]).read_text())
        except (OSError, ValueError):
            return errori
        for tid, v in a.items():
            for campo in v:
                if campo not in b.get(tid, {}):
                    errori.append(f"regressione: indicatori {tid}.{campo} spariti")
    return errori


def controlla() -> list[str]:
    errori: list[str] = []
    radice = STAGING / "data"
    man_path = radice / "manifest.json"
    if not man_path.exists():
        return ["manifest.json assente"]
    m = json.loads(man_path.read_text())
    if m.get("schema") != 1:
        errori.append("schema del manifest non riconosciuto")
    fonti = {f["id"]: f for f in m.get("fonti", [])}
    for f in fonti.values():
        for campo in ("licenza", "attribuzione", "url_pagina", "acquisito_il"):
            if not f.get(campo):
                errori.append(f"fonte {f['id']}: manca {campo}")
    for layer in m.get("layers", []):
        for fid in layer["fonti"]:
            if fid not in fonti:
                errori.append(f"{layer['id']}: fonte {fid} non dichiarata")
            elif not fonti[fid]["redistribuibile"]:
                errori.append(f"{layer['id']}: fonte {fid} non redistribuibile")
        anni = [i["anno"] for i in layer["istanti"]]
        if anni != sorted(set(anni)):
            errori.append(f"{layer['id']}: anni duplicati o non ordinati")
        for ist in layer["istanti"]:
            p = radice / ist["sorgente"]
            if not p.exists():
                errori.append(f"{layer['id']} {ist['anno']}: file mancante {ist['sorgente']}")
                continue
            if p.suffix == ".pmtiles" and p.read_bytes()[:7] != b"PMTiles":
                errori.append(f"{p.name}: non è un archivio PMTiles")
    totale = 0
    for p in radice.rglob("*"):
        if p.is_file():
            totale += p.stat().st_size
            if p.stat().st_size > MAX_FILE:
                errori.append(f"{p.relative_to(radice)}: {p.stat().st_size / 1e6:.0f} MB, oltre il limite per file")
    if totale > MAX_TOTALE:
        errori.append(f"dati pubblicati: {totale / 1e6:.0f} MB, oltre il budget di {MAX_TOTALE / 1e6:.0f} MB")
    if m.get("cambiamenti"):
        idx = radice / m["cambiamenti"]
        if not idx.exists():
            errori.append("cambiamenti: indice mancante")
        else:
            for c in json.loads(idx.read_text()):
                if not (radice / c["sorgente"]).exists():
                    errori.append(f"cambiamenti {c['id']}: file mancante")
                for f in c["fonti"]:
                    if f not in fonti:
                        errori.append(f"cambiamenti {c['id']}: fonte {f} non dichiarata")
                if c["tema"] == "edificato" and not ({c["da"], c["a"]} <= {1975, 1990, 2000}):
                    errori.append(f"cambiamenti {c['id']}: confronto con epoche non osservate")
    if m.get("griglia_ghsl"):
        import gzip

        g = json.loads((radice / m["griglia_ghsl"]).read_text())
        attesi = g["larghezza"] * g["altezza"] * len(g["epoche"]) * 2
        grezzi = gzip.decompress((radice / g["file"]).read_bytes())
        if len(grezzi) != attesi:
            errori.append(f"griglia GHSL: {len(grezzi)} byte invece di {attesi}")
        if any(g["natura"][str(a)] != "osservazione" for a in g["epoche"] if a != 2020):
            errori.append("griglia GHSL: epoca non osservata senza dichiarazione")
    for rel in ("indicatori", "territori"):
        if m.get(rel) and not (radice / m[rel]).exists():
            errori.append(f"{rel}: file {m[rel]} mancante")
    prec_path = PUBLIC_DATA / "manifest.json"
    precedente = json.loads(prec_path.read_text()) if prec_path.exists() else None
    errori += regressioni(m, radice, precedente, PUBLIC_DATA)
    return errori


def main() -> int:
    errori = controlla()
    VALIDATION.mkdir(parents=True, exist_ok=True)
    (VALIDATION / "validation.json").write_text(json.dumps({"errori": errori}, indent=1, ensure_ascii=False))
    if errori:
        print("VALIDAZIONE NON SUPERATA:")
        for e in errori:
            print(" -", e)
        return 1
    print("validazione superata")
    return 0


if __name__ == "__main__":
    sys.exit(main())
