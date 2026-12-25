"""Livelli della macchina del tempo territoriale che non passano dalla pipeline GHSL.

Acqua e terra 1984–2021: JRC Global Surface Water v1.4, livello «transitions» (Pekel et al. 2016),
finestra del Comune letta da GitHub Actions (workflow «Ricerca sulle fonti», script acqua_gsw) e
salvata sul ramo probe-results. Qui la si ritaglia sui confini Istat del Comune, si colora per
classi e si calcolano le superfici con l'area ellissoidica esatta di ogni pixel (nessuna
riproiezione dei valori: le classi restano quelle della fonte).

Uso: python scripts/etl/territorio.py <gsw_transitions.tif> <cartella public/data/territorio>
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Geod
from rasterio.features import geometry_mask
from shapely.geometry import shape
from shapely.ops import unary_union

RADICE = Path(__file__).resolve().parents[2]
CONFINI = RADICE / "public/data/confini/municipalita_venezia_2021.geojson"

# Classi JRC GSW «transitions» (1984 → 2021) raggruppate senza cambiarne il significato.
GRUPPI = {
    "terra_da_acqua": {"classi": [3], "colore": "#f2a33a",
                       "etichetta": "acqua permanente diventata terra"},
    "terra_da_acqua_stagionale": {"classi": [6], "colore": "#f7d08a",
                                  "etichetta": "acqua stagionale diventata terra"},
    "acqua_da_terra": {"classi": [2], "colore": "#33c4ee",
                       "etichetta": "terra diventata acqua permanente"},
    "acqua_da_terra_stagionale": {"classi": [5], "colore": "#9fe2f5",
                                  "etichetta": "terra diventata acqua stagionale"},
}


def area_pixel(transform, righe: int, colonne: int) -> np.ndarray:
    """Area in m² di ogni riga di pixel (griglia in gradi), calcolata sull'ellissoide WGS84."""
    g = Geod(ellps="WGS84")
    dx, dy = transform.a, transform.e
    x0, y0 = transform.c, transform.f
    aree = np.empty(righe)
    for r in range(righe):
        lat1, lat2 = y0 + r * dy, y0 + (r + 1) * dy
        a, _ = g.polygon_area_perimeter([x0, x0 + dx, x0 + dx, x0], [lat1, lat1, lat2, lat2])
        aree[r] = abs(a)
    return np.repeat(aree[:, None], colonne, axis=1)


def acqua(src: Path, dest: Path) -> dict:
    dest.mkdir(parents=True, exist_ok=True)
    feats = json.loads(CONFINI.read_text())["features"]
    comune = unary_union([shape(f["geometry"]) for f in feats])
    with rasterio.open(src) as s:
        t = s.read(1)
        tr, crs = s.transform, s.crs
    dentro = geometry_mask([comune.__geo_interface__], out_shape=t.shape, transform=tr, invert=True)
    aree = area_pixel(tr, *t.shape)
    rgba = np.zeros((4, *t.shape), dtype=np.uint8)
    statistiche: dict = {"comune": {}, "municipalita": {}}
    for k, g in GRUPPI.items():
        m = dentro & np.isin(t, g["classi"])
        r, gg, b = (int(g["colore"][i:i + 2], 16) for i in (1, 3, 5))
        rgba[0][m], rgba[1][m], rgba[2][m], rgba[3][m] = r, gg, b, 255
        statistiche["comune"][k] = round(float(aree[m].sum()) / 1e4, 1)
        for f in feats:
            mm = m & geometry_mask([f["geometry"]], out_shape=t.shape, transform=tr, invert=True)
            statistiche["municipalita"].setdefault(f["properties"]["id"], {})[k] = round(
                float(aree[mm].sum()) / 1e4, 1)
    tmp = dest / "acqua.rgba.tif"
    prof = {"driver": "GTiff", "height": t.shape[0], "width": t.shape[1], "count": 4, "dtype": "uint8",
            "crs": crs, "transform": tr, "photometric": "RGB", "alpha": "YES"}
    with rasterio.open(tmp, "w", **prof) as d:
        d.write(rgba)
    out = dest / "acqua_1984_2021.pmtiles"
    out.unlink(missing_ok=True)
    subprocess.run(["rio", "pmtiles", str(tmp), str(out), "--format", "PNG", "--rgba", "--resampling",
                    "nearest", "--tile-size", "512", "--zoom-levels", "9..14", "--silent", "-j", "2"],
                   check=True)
    tmp.unlink()
    return {
        "id": "acqua-terra",
        "sorgente": "territorio/acqua_1984_2021.pmtiles",
        "da": 1984, "a": 2021, "risoluzione_m": 30, "natura": "osservazione",
        "fonte": "JRC Global Surface Water v1.4 (transitions), Pekel et al., Nature 540, 2016",
        "licenza": "Dati Copernicus, uso libero con citazione della fonte",
        "url": "https://global-surface-water.appspot.com/",
        "legenda": [{"chiave": k, "colore": g["colore"], "etichetta": g["etichetta"]} for k, g in GRUPPI.items()],
        "unita": "ettari, entro i confini Istat 2021 del Comune",
        "statistiche": statistiche,
        "nota": ("Confronto tra il primo e l'ultimo anno della serie 1984–2021, ricavato dalla storia "
                 "mensile di ogni pixel Landsat. Le classi «stagionali» comprendono aree che si "
                 "allagano solo in parte dell'anno; la marea non è del tutto separabile."),
    }


if __name__ == "__main__":
    info = acqua(Path(sys.argv[1]), Path(sys.argv[2]))
    print(json.dumps(info["statistiche"]["comune"], indent=1))
    (Path(sys.argv[2]) / "acqua.json").write_text(json.dumps(info, ensure_ascii=False, indent=1))
