"""Costruzione di public/data/manifest.json (in staging) a partire dai risultati dell'elaborazione."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone

from config import MANIFESTS, STAGING
from sources import FONTI

BBOX_COMUNE = [12.17, 45.18, 12.60, 45.58]


def _fonte_pubblica(f: dict, acquisito: str) -> dict:
    stato = f.get("stato_forzato") or ("acquisita e validata" if f["redistribuibile"] else "consultabile ma non redistribuibile")
    out = {k: f[k] for k in ("id", "nome", "ente", "url_pagina", "licenza", "attribuzione", "redistribuibile") if k in f}
    for k in ("url_download", "url_licenza", "versione", "periodo", "note"):
        if f.get(k):
            out[k] = f[k]
    out["acquisito_il"] = acquisito
    out["stato"] = stato
    return out


def _date_acquisizione() -> dict[str, str]:
    reg = MANIFESTS / "downloads.json"
    if not reg.exists():
        return {}
    date: dict[str, str] = {}
    for chiave, v in json.loads(reg.read_text()).items():
        fid = chiave.split("/", 1)[0]
        d = v["acquisito_il"][:10]
        date[fid] = max(date.get(fid, d), d)
    return date


def scrivi_manifest(r: dict, log) -> None:
    oggi = datetime.now(timezone.utc).date().isoformat()
    date = _date_acquisizione()
    layers = []
    usate: set[str] = set()

    if r.get("ghsl_istanti"):
        layers.append({
            "id": "edificato-ghsl",
            "titolo": "Superficie edificata",
            "descrizione": (
                "Quota di ciascuna cella di 1 ettaro coperta da edifici, secondo il Global Human Settlement "
                "Layer. È una stima satellitare a 100 m: mostra l'espansione del costruito, non i singoli edifici. "
                "Solo 1975, 1990 e 2000 sono epoche osservate; le altre sono interpolate dalla fonte e 2025–2030 "
                "sono proiezioni."
            ),
            "gruppo": "costruito",
            "tipo": "raster-dati",
            "fonti": ["ghsl-built-s"],
            "istanti": r["ghsl_istanti"],
            "legenda": {
                "tipo": "classi",
                "titolo": "Quota edificata della cella",
                "classi": [
                    {"valore": 1, "etichetta": "5–15%", "colore": "#2c3e46"},
                    {"valore": 2, "etichetta": "15–30%", "colore": "#45626b"},
                    {"valore": 3, "etichetta": "30–50%", "colore": "#7a8f86"},
                    {"valore": 4, "etichetta": "50–75%", "colore": "#c7ac78"},
                    {"valore": 5, "etichetta": "oltre 75%", "colore": "#efd9a8"},
                ],
            },
            "confronto_pixel": True,
            "bounds": BBOX_COMUNE,
            "minzoom": 8,
            "maxzoom": 13,
            "attribuzione": "GHS-BUILT-S R2023A, European Commission JRC (CC BY 4.0)",
        })
        usate.add("ghsl-built-s")

    if r.get("ccs_istanti"):
        from process import CCS_L1

        layers.append({
            "id": "copertura-suolo",
            "titolo": "Copertura del suolo",
            "descrizione": (
                "Carta di copertura del suolo della Regione del Veneto, classi del primo livello Corine. "
                "È una cartografia vettoriale di dettaglio ricavata da ortofoto: le differenze tra edizioni possono "
                "dipendere anche dai cambi di metodo (2007 e 2021), segnalati nel cartiglio."
            ),
            "gruppo": "suolo",
            "tipo": "vettoriale",
            "codifica": "ccs:l1",
            "fonti": ["rv-ccs"],
            "istanti": r["ccs_istanti"],
            "legenda": {
                "tipo": "classi",
                "titolo": "Copertura del suolo (1° livello)",
                "classi": [{"valore": k, "etichetta": v[0], "colore": v[1]} for k, v in CCS_L1.items()],
            },
            "confronto_pixel": True,
            "bounds": BBOX_COMUNE,
            "minzoom": 8,
            "maxzoom": 15,
            "attribuzione": "Carta di copertura del suolo, Regione del Veneto (IODL 2.0)",
        })
        usate.add("rv-ccs")

    if r.get("satellite"):
        from satellite import layers_manifest

        # le immagini aprono l'elenco (Landsat per primo): sono la macchina del tempo
        immagini = layers_manifest(r["satellite"]["istanti"])
        layers[:0] = immagini
        for l in immagini:
            usate.update(l["fonti"])

    for extra in r.get("layers_extra", []):
        layers.append(extra)
        usate.update(extra["fonti"])

    fonti = [_fonte_pubblica(f, date.get(f["id"], oggi)) for f in FONTI if f["id"] in usate or f["id"] in r.get("fonti_extra", set())]

    manifest = {
        "schema": 1,
        "generato_il": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "build_id": os.environ.get("GITHUB_RUN_ID", "locale"),
        "fonti": fonti,
        "layers": layers,
    }
    if r.get("indicatori"):
        manifest["indicatori"] = r["indicatori"]
    if r.get("territori"):
        manifest["territori"] = r["territori"]
    if r.get("cambiamenti"):
        manifest["cambiamenti"] = r["cambiamenti"]
    if r.get("griglia_ghsl"):
        manifest["griglia_ghsl"] = r["griglia_ghsl"]
    if r.get("basemap"):
        manifest["basemap"] = r["basemap"]
    dst = STAGING / "data" / "manifest.json"
    dst.write_text(json.dumps(manifest, indent=1, ensure_ascii=False))
    log("manifest", "ok", layers=len(layers), fonti=len(fonti))
