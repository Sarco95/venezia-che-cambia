"""Modalità «Che cosa è cambiato?»: prodotti di variazione tra due date compatibili.

- Edificato GHSL: differenza di superficie edificata per cella tra epoche **osservate**
  (1975, 1990, 2000). Le epoche interpolate non entrano nei confronti.
- Copertura del suolo (CCS): transizioni tra classi di 1° livello entro serie con lo stesso
  metodo (2012–2020; 2021–2023). Le coppie a cavallo dei cambi di metodo sono escluse.

Ogni prodotto ha una mappa (PMTiles) e una quantificazione per Comune e municipalità.
"""

from __future__ import annotations

import itertools
import json
import subprocess
from pathlib import Path

from config import PROCESSED, STAGING

CRS_AREA = "EPSG:3035"
MOLLWEIDE = "ESRI:54009"

GHSL_OSSERVATE = (1975, 1990, 2000)
CCS_SERIE = ((2012, 2015, 2018, 2020), (2021, 2022, 2023))

# soglie sulla variazione di superficie edificata per cella da 1 ha (m²)
GHSL_CLASSI_VAR = [
    (-10001, -2000, "#4f9a94", "diminuzione oltre 20 punti"),
    (-2000, -500, "#9bc8c3", "diminuzione 5–20 punti"),
    (500, 2000, "#e3b778", "aumento 5–20 punti"),
    (2000, 10001, "#c85d4b", "aumento oltre 20 punti"),
]

TRANSIZIONI = {
    "artificializzazione": ("#c85d4b", "Diventa superficie artificiale"),
    "rinaturalizzazione": ("#5f8a62", "Da artificiale a non artificiale"),
    "agricolo-naturale": ("#9bc8c3", "Da agricolo a bosco, zona umida o acqua"),
    "naturale-agricolo": ("#d9ae72", "Da bosco, zona umida o acqua ad agricolo"),
    "altre": ("#8b9599", "Altre transizioni tra classi naturali"),
}


def _tipo_transizione(da: str, a: str) -> str:
    if a == "1":
        return "artificializzazione"
    if da == "1":
        return "rinaturalizzazione"
    if da == "2":
        return "agricolo-naturale"
    if a == "2":
        return "naturale-agricolo"
    return "altre"


def ghsl_variazioni(munic, comune, log) -> list[dict]:
    import numpy as np
    import rasterio
    from exactextract import exact_extract

    from process import raster_a_pmtiles

    out = []
    zone = munic.to_crs(MOLLWEIDE).assign(tid=munic["id"].values)
    zc = comune.to_crs(MOLLWEIDE).assign(tid="comune")
    for a, b in itertools.combinations(GHSL_OSSERVATE, 2):
        with rasterio.open(PROCESSED / "ghsl" / f"built_s_{a}.tif") as ra, \
             rasterio.open(PROCESSED / "ghsl" / f"built_s_{b}.tif") as rb:
            va, vb = ra.read(1).astype("float64"), rb.read(1).astype("float64")
            nod = ra.nodata
            valido = (va != nod) & (vb != nod) if nod is not None else np.ones_like(va, bool)
            diff = np.where(valido, vb - va, np.nan)
            prof = ra.profile | {"dtype": "float32", "nodata": np.nan, "compress": "deflate"}
        base = PROCESSED / "cambiamenti"
        base.mkdir(parents=True, exist_ok=True)
        tif_d = base / f"ghsl_{a}_{b}.tif"
        tif_p = base / f"ghsl_{a}_{b}_aumenti.tif"
        tif_n = base / f"ghsl_{a}_{b}_diminuzioni.tif"
        for path, arr in ((tif_d, diff), (tif_p, np.where(diff > 0, diff, 0)), (tif_n, np.where(diff < 0, -diff, 0))):
            with rasterio.open(path, "w", **prof) as w:
                w.write(arr.astype("float32"), 1)
        stat: dict = {}
        for nome, zz in (("comune", zc), ("municipalita", zone)):
            sp = exact_extract(str(tif_p), zz, ["sum"], include_cols=["tid"], output="pandas")
            sn = exact_extract(str(tif_n), zz, ["sum"], include_cols=["tid"], output="pandas")
            for (_, rp), (_, rn) in zip(sp.iterrows(), sn.iterrows()):
                stat[rp["tid"]] = {"aumenti_m2": round(float(rp["sum"])), "diminuzioni_m2": round(float(rn["sum"])),
                                   "saldo_m2": round(float(rp["sum"]) - float(rn["sum"]))}
        dst = STAGING / "data" / "cambiamenti" / f"ghsl_{a}_{b}.pmtiles"
        raster_a_pmtiles(tif_d, dst, [(lo, hi, c) for lo, hi, c, _ in GHSL_CLASSI_VAR], scala=1, maxzoom=13)
        out.append({
            "id": f"ghsl-{a}-{b}", "tema": "edificato", "da": a, "a": b, "tipo": "raster-dati",
            "sorgente": f"cambiamenti/{dst.name}", "fonti": ["ghsl-built-s"], "risoluzione_m": 100,
            "legenda": [{"valore": i, "etichetta": e, "colore": c} for i, (_, _, c, e) in enumerate(GHSL_CLASSI_VAR)],
            "statistiche": stat,
            "nota": ("Variazione della superficie edificata stimata in ogni cella da 1 ettaro tra due epoche osservate "
                     "del GHSL. Le celle con variazione inferiore a 5 punti percentuali sono considerate stabili e non "
                     "colorate. Non indica edifici costruiti o demoliti uno per uno."),
        })
        log("cambiamenti_ghsl", "ok", coppia=f"{a}-{b}", comune=stat.get("comune"))
    return out


def ccs_transizioni(munic, log) -> list[dict]:
    import geopandas as gpd

    out = []
    zone = munic.to_crs(CRS_AREA)[["id", "geometry"]]
    for serie in CCS_SERIE:
        coppie = list(itertools.pairwise(serie)) + ([(serie[0], serie[-1])] if len(serie) > 2 else [])
        for a, b in coppie:
            ga = gpd.read_file(PROCESSED / "ccs" / f"ccs_{a}.gpkg")[["l1", "geometry"]].to_crs(CRS_AREA)
            gb = gpd.read_file(PROCESSED / "ccs" / f"ccs_{b}.gpkg")[["l1", "geometry"]].to_crs(CRS_AREA)
            ga["geometry"] = ga.geometry.make_valid()
            gb["geometry"] = gb.geometry.make_valid()
            x = gpd.overlay(ga.rename(columns={"l1": "da"}), gb.rename(columns={"l1": "a"}),
                            how="intersection", keep_geom_type=True)
            x = x[x["da"] != x["a"]].copy()
            x["tipo"] = [_tipo_transizione(str(d), str(t)) for d, t in zip(x["da"], x["a"])]
            x = x[x.area > 1.0]  # scarti numerici dell'overlay sotto 1 m²
            # quantificazione per territorio
            xi = gpd.overlay(x[["da", "a", "tipo", "geometry"]], zone, how="intersection", keep_geom_type=True)
            xi["ha"] = xi.area / 1e4
            stat: dict = {"comune": {}}
            for tipo, v in x.assign(ha=x.area / 1e4).groupby("tipo")["ha"].sum().items():
                if v >= 0.005:
                    stat["comune"][tipo] = round(float(v), 2)
            for (tid, tipo), v in xi.groupby(["id", "tipo"])["ha"].sum().items():
                if v >= 0.005:
                    stat.setdefault(tid, {})[tipo] = round(float(v), 2)
            matrice = {f"{d}>{t}": round(float(v), 2)
                       for (d, t), v in x.assign(ha=x.area / 1e4).groupby(["da", "a"])["ha"].sum().items() if v >= 0.005}
            geo = PROCESSED / "cambiamenti" / f"ccs_{a}_{b}.geojsonl"
            geo.parent.mkdir(parents=True, exist_ok=True)
            x[["da", "a", "tipo", "geometry"]].to_crs("EPSG:4326").to_file(geo, driver="GeoJSONSeq", COORDINATE_PRECISION=6)
            dst = STAGING / "data" / "cambiamenti" / f"ccs_{a}_{b}.pmtiles"
            dst.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["tippecanoe", "-o", str(dst), "--force", "-l", "transizioni", "-Z8", "-z15",
                            "--no-tile-size-limit", "--coalesce-densest-as-needed", "-y", "da", "-y", "a", "-y", "tipo",
                            "-q", str(geo)], check=True)
            geo.unlink()
            out.append({
                "id": f"ccs-{a}-{b}", "tema": "copertura", "da": a, "a": b, "tipo": "vettoriale",
                "codifica": "transizioni:tipo",
                "sorgente": f"cambiamenti/{dst.name}", "fonti": ["rv-ccs"],
                "legenda": [{"valore": k, "etichetta": v[1], "colore": v[0]} for k, v in TRANSIZIONI.items()],
                "statistiche": stat, "matrice_comune_ha": matrice,
                "nota": ("Aree in cui la classe di copertura di 1° livello cambia tra le due edizioni della carta "
                         "regionale, entrambe con lo stesso metodo. Parte delle differenze può dipendere da correzioni "
                         "di fotointerpretazione e non da trasformazioni reali."),
            })
            log("cambiamenti_ccs", "ok", coppia=f"{a}-{b}", comune=stat["comune"])
    return out


def main(comune, munic, log) -> list[dict]:
    from process import passo

    prodotti = []
    for nome, f in (("cambiamenti_ghsl", lambda: ghsl_variazioni(munic, comune, log)),
                    ("cambiamenti_ccs", lambda: ccs_transizioni(munic, log))):
        r = passo(nome, f)
        if r:
            prodotti.extend(r)
    (STAGING / "data" / "cambiamenti").mkdir(parents=True, exist_ok=True)
    (STAGING / "data" / "cambiamenti" / "indice.json").write_text(json.dumps(prodotti, ensure_ascii=False, indent=1))
    return prodotti


__all__ = ["main", "Path"]
