"""Elaborazione: dai file originali agli artefatti per il sito (in data/staging).

Ogni passo è una funzione indipendente che registra cosa ha prodotto e con quali
limitazioni; un passo che fallisce non blocca gli altri, ma il suo layer non entra nel
manifest (e quindi nel sito). Calcoli di superficie in EPSG:3035 (equivalente) o nella
proiezione equivalente nativa della fonte (Mollweide per GHSL).
"""

from __future__ import annotations

import json
import shutil
import subprocess
import traceback
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from config import ISTAT_COMUNE_VENEZIA, PROCESSED, RAW, STAGING, VALIDATION

CRS_AREA = "EPSG:3035"  # ETRS89-LAEA: equivalente, adatta alle superfici in Europa
MOLLWEIDE = "ESRI:54009"

LOG: list[dict] = []


def log(passo: str, esito: str, **dettagli) -> None:
    rec = {"passo": passo, "esito": esito, **dettagli}
    LOG.append(rec)
    print(f"[{esito}] {passo} {json.dumps(dettagli, ensure_ascii=False)[:400]}", flush=True)


def membro(zip_path: Path, *suffissi: str, contiene: str = "") -> str:
    with zipfile.ZipFile(zip_path) as z:
        for n in z.namelist():
            if n.lower().endswith(suffissi) and contiene.lower() in n.lower():
                return n
    raise FileNotFoundError(f"nessun {suffissi} con «{contiene}» in {zip_path.name}")


# ---------------------------------------------------------------- confini

def confine_comune():
    """Confine del Comune di Venezia dai limiti Istat al 1/1/2026."""
    import geopandas as gpd

    z = RAW / "istat-confini" / "Limiti01012026.zip"
    shp = membro(z, ".shp", contiene="Com0")
    gdf = gpd.read_file(f"/vsizip/{z}/{shp}")
    col = next(c for c in gdf.columns if c.upper() == "PRO_COM_T")
    ve = gdf[gdf[col] == ISTAT_COMUNE_VENEZIA].copy()
    if len(ve) != 1:
        raise ValueError(f"atteso 1 poligono per {ISTAT_COMUNE_VENEZIA}, trovati {len(ve)}")
    ve["geometry"] = ve.geometry.make_valid()
    area_km2 = float(ve.to_crs(CRS_AREA).area.iloc[0] / 1e6)
    log("confine_comune", "ok", crs=str(gdf.crs), area_km2=round(area_km2, 2), shp=shp)
    out = PROCESSED / "confini"
    out.mkdir(parents=True, exist_ok=True)
    ve[["geometry"]].assign(id="comune", nome="Comune di Venezia").to_file(out / "comune.gpkg", driver="GPKG")
    return ve


def municipalita(comune):
    """Le 6 municipalità come aree subcomunali Istat 2021 (livello 1), con i dati del censimento 2021."""
    import geopandas as gpd

    z = RAW / "istat-basi-2021" / "ASC_21.zip"
    gdf = gpd.read_file(f"/vsizip/{z}/ASC_Liv_1_2021.shp", encoding="UTF-8")
    m = gdf[gdf["PRO_COM"].astype(int) == int(ISTAT_COMUNE_VENEZIA)].copy()
    if len(m) != 6:
        raise ValueError(f"attese 6 municipalità, trovate {len(m)}")
    m["geometry"] = m.geometry.make_valid()
    m["id"] = "m" + m["COD_ASC1"].astype(int).astype(str)
    m["nome"] = m["DEN_ASC1"].str.strip()
    m = m.to_crs(comune.crs)
    # coerenza geometrica con il confine comunale 2026 (le basi 2021 possono differire di poco)
    a_m = float(m.to_crs(CRS_AREA).area.sum())
    a_c = float(comune.to_crs(CRS_AREA).area.sum())
    log("municipalita", "ok", nomi=list(m["nome"]), area_municipalita_km2=round(a_m / 1e6, 2),
        area_comune_km2=round(a_c / 1e6, 2), scarto_pct=round((a_m - a_c) / a_c * 100, 3))
    out = PROCESSED / "confini"
    m[["id", "nome", "POP21", "FAM21", "ABI21", "EDI21", "geometry"]].to_file(out / "municipalita.gpkg", driver="GPKG")
    return m.sort_values("id")


# ---------------------------------------------------------------- GHSL

GHSL_CLASSI = [  # quota di superficie edificata nella cella da 1 ha
    (0.0, 0.05, None),
    (0.05, 0.15, "#2c3e46"),
    (0.15, 0.30, "#45626b"),
    (0.30, 0.50, "#7a8f86"),
    (0.50, 0.75, "#c7ac78"),
    (0.75, 1.01, "#efd9a8"),
]


def _mosaico_ghsl(prodotto: str, anno: int, finestra_moll) -> tuple:
    """Legge e unisce le tile R4_C19 e R4_C20 sulla finestra del Comune (Mollweide)."""
    import rasterio
    from rasterio.merge import merge

    from sources import GHSL_TILES

    srcs = []
    for tile in GHSL_TILES:
        base = f"GHS_{prodotto}_E{anno}_GLOBE_R2023A_54009_100_V1_0_{tile}"
        z = RAW / ("ghsl-built-s" if prodotto == "BUILT_S" else "ghsl-pop") / f"{base}.zip"
        tif = membro(z, ".tif")
        srcs.append(rasterio.open(f"/vsizip/{z}/{tif}"))
    arr, transform = merge(srcs, bounds=finestra_moll, nodata=srcs[0].nodata)
    nodata = srcs[0].nodata
    crs = srcs[0].crs
    for s in srcs:
        s.close()
    return arr[0], transform, crs, nodata


def ghsl(comune, munic=None) -> dict:
    """Serie GHSL: superficie edificata e popolazione stimata, ritagliate sul Comune."""
    import numpy as np
    import rasterio
    from exactextract import exact_extract

    from sources import GHSL_EPOCHE, GHSL_NATURA

    ve_moll = comune.to_crs(MOLLWEIDE)
    minx, miny, maxx, maxy = ve_moll.total_bounds
    pad = 2000
    finestra = (np.floor((minx - pad) / 100) * 100, np.floor((miny - pad) / 100) * 100,
                np.ceil((maxx + pad) / 100) * 100, np.ceil((maxy + pad) / 100) * 100)
    out = PROCESSED / "ghsl"
    out.mkdir(parents=True, exist_ok=True)
    serie = []
    for anno in GHSL_EPOCHE:
        riga = {"anno": anno, "natura": GHSL_NATURA[anno]}
        for prodotto, chiave in (("BUILT_S", "edificato_m2"), ("POP", "popolazione_stimata")):
            arr, transform, crs, nodata = _mosaico_ghsl(prodotto, anno, finestra)
            dst = out / f"{prodotto.lower()}_{anno}.tif"
            prof = {"driver": "GTiff", "height": arr.shape[0], "width": arr.shape[1], "count": 1,
                    "dtype": arr.dtype, "crs": crs, "transform": transform, "nodata": nodata,
                    "compress": "deflate", "predictor": 2 if arr.dtype.kind in "iu" else 3}
            with rasterio.open(dst, "w", **prof) as w:
                w.write(arr, 1)
            # somma con copertura frazionaria esatta delle celle sul confine (Mollweide è equivalente)
            stats = exact_extract(str(dst), ve_moll, ["sum"], output="pandas")
            riga[chiave] = float(stats["sum"].iloc[0])
            if munic is not None:
                mm = munic.to_crs(MOLLWEIDE)
                st = exact_extract(str(dst), mm, ["sum"], include_cols=["id"], output="pandas")
                riga[f"{chiave}_per_territorio"] = {r["id"]: float(r["sum"]) for _, r in st.iterrows()}
        serie.append(riga)
        log("ghsl", "ok", anno=anno, edificato_ha=round(riga["edificato_m2"] / 1e4, 1),
            pop=round(riga["popolazione_stimata"]))
    (out / "serie_comune.json").write_text(json.dumps(serie, indent=1))
    return {"serie": serie, "finestra_moll": finestra}


def ghsl_age(comune) -> list[dict]:
    """GHS-AGE: epoca in cui ogni cella ha raggiunto metà della superficie edificata del 2020."""
    import csv
    import io

    import numpy as np
    import rasterio
    from rasterio.windows import from_bounds

    z = RAW / "ghsl-age" / "GHS_AGE_1975052020_GLOBE_R2025A_54009_100_V1_0.zip"
    tif = membro(z, ".tif")
    with zipfile.ZipFile(z) as zz:
        legenda_csv = zz.read(membro(z, ".csv")).decode("utf-8", "replace")
    righe = list(csv.reader(io.StringIO(legenda_csv)))
    log("ghsl_age", "legenda", righe=righe[:20])
    ve = comune.to_crs(MOLLWEIDE)
    minx, miny, maxx, maxy = ve.total_bounds
    with rasterio.open(f"/vsizip/{z}/{tif}") as src:
        win = from_bounds(minx - 2000, miny - 2000, maxx + 2000, maxy + 2000, src.transform).round_offsets().round_lengths()
        arr = src.read(1, window=win)
        prof = {"driver": "GTiff", "height": arr.shape[0], "width": arr.shape[1], "count": 1,
                "dtype": arr.dtype, "crs": src.crs, "transform": src.window_transform(win),
                "nodata": src.nodata, "compress": "deflate"}
    dst = PROCESSED / "ghsl" / "age_1975_2020.tif"
    with rasterio.open(dst, "w", **prof) as w:
        w.write(arr, 1)
    valori, conteggi = np.unique(arr, return_counts=True)
    log("ghsl_age", "ok", valori={int(v): int(c) for v, c in zip(valori, conteggi)}, nodata=prof.get("nodata"))
    return righe


# ---------------------------------------------------------------- copertura del suolo (CCS)

CCS_L1 = {
    "1": ("Superfici artificiali", "#c85d4b"),
    "2": ("Superfici agricole", "#c9b27a"),
    "3": ("Boschi e ambienti seminaturali", "#5f8a62"),
    "4": ("Zone umide", "#7fb3ad"),
    "5": ("Corpi idrici", "#2f6177"),
}


def ccs(comune, munic) -> dict:
    """Carta di copertura del suolo: ritaglio sul Comune, classe di 1° livello, superfici per territorio."""
    import geopandas as gpd
    import pandas as pd

    from datasets import CCS_LAYERS

    out = PROCESSED / "ccs"
    out.mkdir(parents=True, exist_ok=True)
    ve = comune.to_crs("EPSG:4326")
    serie: dict = {}
    for anno in CCS_LAYERS:
        z = RAW / "rv-ccs" / f"ccs_{anno}.zip"
        shp = membro(z, ".shp")
        g = gpd.read_file(f"/vsizip/{z}/{shp}")
        if g.crs is None:
            raise ValueError(f"CCS {anno}: CRS assente")
        g = g.to_crs("EPSG:4326")
        col1 = "lc_i_lvl" if "lc_i_lvl" in g.columns else "clc_lvl_1"
        col3 = "codice" if "codice" in g.columns else "clc_lv_all"
        etich = "legenda" if "legenda" in g.columns else "clc_lv_lbl"
        g["l1"] = g[col1].astype(str).str.extract(r"(\d)")[0]
        g["cod"] = g[col3].astype(str)
        g["descr"] = g[etich].astype(str)
        g["geometry"] = g.geometry.make_valid()
        g = gpd.clip(g[["l1", "cod", "descr", "geometry"]], ve)
        g = g[~g.geometry.is_empty & g.geometry.notna()]
        ignote = sorted(set(g["l1"].dropna()) - set(CCS_L1))
        if ignote or g["l1"].isna().any():
            log("ccs", "avviso", anno=anno, classi_ignote=ignote, senza_classe=int(g["l1"].isna().sum()))
        g.to_file(out / f"ccs_{anno}.gpkg", driver="GPKG")
        # superfici per classe, per comune e municipalità (in proiezione equivalente)
        ga = g.to_crs(CRS_AREA)
        ga["ha"] = ga.area / 1e4
        tot = ga.groupby("l1")["ha"].sum().round(2).to_dict()
        inter = gpd.overlay(ga[["l1", "geometry"]], munic.to_crs(CRS_AREA)[["id", "geometry"]], how="intersection")
        inter["ha"] = inter.area / 1e4
        per = {k: v.groupby("l1")["ha"].sum().round(2).to_dict() for k, v in inter.groupby("id")}
        serie[anno] = {"comune": tot, **per}
        log("ccs", "ok", anno=anno, poligoni=len(g), ettari_per_classe=tot)
    (out / "serie.json").write_text(json.dumps(serie, indent=1))
    _ = pd  # pandas usato da geopandas
    return serie


def tile_ccs() -> list[dict]:
    from datasets import CCS_LAYERS

    istanti = []
    for anno in CCS_LAYERS:
        src = PROCESSED / "ccs" / f"ccs_{anno}.gpkg"
        geojson = PROCESSED / "ccs" / f"ccs_{anno}.geojson"
        subprocess.run(["ogr2ogr", "-f", "GeoJSONSeq", str(geojson), str(src), "-t_srs", "EPSG:4326",
                        "-lco", "COORDINATE_PRECISION=6"], check=True)
        dst = STAGING / "data" / "ccs" / f"ccs_{anno}.pmtiles"
        dst.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["tippecanoe", "-o", str(dst), "--force", "-l", "ccs", "-Z8", "-z15",
                        "--no-tile-size-limit", "--coalesce-densest-as-needed", "--detect-shared-borders",
                        "--simplification=2", "-y", "l1", "-y", "cod", "-y", "descr", "-q", str(geojson)], check=True)
        geojson.unlink()
        istanti.append({"anno": anno, "natura": "osservazione", "sorgente": f"ccs/ccs_{anno}.pmtiles",
                        "risoluzione_m": 5 if anno >= 2012 else 10,
                        **({"note": "Edizione con metodologia e legenda diverse dalle successive: le variazioni rispetto al 2012 possono dipendere dal metodo."} if anno == 2007 else {}),
                        **({"note": "Dal 2021 la banda dati usa la nuova struttura Corine a 5 livelli: confrontare con cautela con gli anni precedenti."} if anno == 2021 else {})})
    log("tile_ccs", "ok", istanti=len(istanti))
    return istanti


# ---------------------------------------------------------------- ISPRA

def ispra() -> dict:
    """Indicatori comunali di consumo di suolo per Venezia (edizione 2026)."""
    import re

    import pandas as pd

    x = RAW / "ispra-consumo-suolo-2026" / "consumo_suolo_2026_dati_principali.xlsx"
    df = pd.read_excel(x, sheet_name="Comuni_2006_2025")
    riga = df[df["PRO_COM"].astype(int) == int(ISTAT_COMUNE_VENEZIA)]
    if len(riga) != 1:
        raise ValueError(f"ISPRA: attesa una riga per Venezia, trovate {len(riga)}")
    r = riga.iloc[0]
    stock_ha, stock_pct, flussi = {}, {}, []
    for col in df.columns:
        c = str(col)
        m = re.match(r"Suolo consumato (\d{4}) \[ettari\]", c)
        if m:
            stock_ha[int(m.group(1))] = float(r[col])
        m = re.match(r"Suolo consumato (\d{4}) \[%\]", c)
        if m:
            stock_pct[int(m.group(1))] = float(r[col])
        m = re.match(r"(Incremento netto|Incremento lordo|Ripristino) (\d{4})-(\d{4}) \[ettari\]", c)
        if m:
            flussi.append({"voce": m.group(1), "da": int(m.group(2)), "a": int(m.group(3)), "ettari": float(r[col])})
    log("ispra", "ok", nome=str(r["Nome_Comune"]), anni_stock=sorted(stock_ha), flussi=len(flussi),
        colonne=[str(c) for c in df.columns])
    return {"stock_ettari": stock_ha, "stock_percentuale": stock_pct, "flussi": flussi}


# ---------------------------------------------------------------- tile raster

def raster_a_pmtiles(src_tif: Path, dst: Path, colori: list[tuple[float, float, str | None]], scala: float,
                     maxzoom: int, minzoom: int = 8) -> None:
    """Colora un raster quantitativo per classi e produce un archivio PMTiles (PNG con trasparenza).

    La riproiezione verso EPSG:3857 avviene in rio-pmtiles con ricampionamento «nearest»:
    nessuna interpolazione dei valori, nessun dettaglio inventato.
    """
    import numpy as np
    import rasterio

    with rasterio.open(src_tif) as s:
        dati = s.read(1).astype("float64")
        nod = s.nodata
        valido = np.isfinite(dati) if nod is None else (dati != nod) & np.isfinite(dati)
        q = np.where(valido, dati / scala, np.nan)
        rgba = np.zeros((4, *q.shape), dtype=np.uint8)
        for lo, hi, col in colori:
            if col is None:
                continue
            m = valido & (q >= lo) & (q < hi)
            r, g, b = (int(col[i:i + 2], 16) for i in (1, 3, 5))
            rgba[0][m], rgba[1][m], rgba[2][m], rgba[3][m] = r, g, b, 255
        tmp = dst.with_suffix(".rgba.tif")
        prof = {"driver": "GTiff", "height": s.height, "width": s.width, "count": 4, "dtype": "uint8",
                "crs": s.crs, "transform": s.transform, "photometric": "RGB", "alpha": "YES"}
        dst.parent.mkdir(parents=True, exist_ok=True)
        with rasterio.open(tmp, "w", **prof) as d:
            d.write(rgba)
    if dst.exists():
        dst.unlink()
    subprocess.run(["rio", "pmtiles", str(tmp), str(dst), "--format", "PNG", "--rgba", "--resampling", "nearest",
                    "--tile-size", "512", "--zoom-levels", f"{minzoom}..{maxzoom}", "--silent", "-j", "2"],
                   check=True)
    tmp.unlink()


def tile_ghsl(info: dict) -> list[dict]:
    from sources import GHSL_EPOCHE, GHSL_NATURA

    istanti = []
    for anno in GHSL_EPOCHE:
        dst = STAGING / "data" / "ghsl" / f"edificato_{anno}.pmtiles"
        raster_a_pmtiles(PROCESSED / "ghsl" / f"built_s_{anno}.tif", dst, GHSL_CLASSI, scala=10000, maxzoom=13)
        istanti.append({"anno": anno, "natura": GHSL_NATURA[anno], "sorgente": f"ghsl/edificato_{anno}.pmtiles",
                        "risoluzione_m": 100})
    log("tile_ghsl", "ok", istanti=len(istanti))
    return istanti


# ---------------------------------------------------------------- base cartografica

def basemap() -> dict:
    """Estratto della build Protomaps (OpenStreetMap) sul riquadro del Comune: base self-hosted."""
    import urllib.request

    with urllib.request.urlopen("https://build-metadata.protomaps.dev/builds.json", timeout=60) as r:  # noqa: S310
        builds = json.load(r)
    ultima = max(builds, key=lambda b: b["key"])
    url = f"https://build.protomaps.com/{ultima['key']}"
    dst = STAGING / "data" / "base" / "osm-venezia.pmtiles"
    dst.parent.mkdir(parents=True, exist_ok=True)
    w, s_, e, n = 12.10, 45.15, 12.65, 45.62
    subprocess.run(["pmtiles", "extract", url, str(dst), f"--bbox={w},{s_},{e},{n}", "--maxzoom=15"],
                   check=True, timeout=1800)
    log("basemap", "ok", build=ultima["key"], schema=ultima.get("version"), mb=round(dst.stat().st_size / 1e6, 1))
    return {
        "sorgente": "base/osm-venezia.pmtiles",
        "attribuzione": "© OpenStreetMap contributors (ODbL), build Protomaps " + ultima["key"].removesuffix(".pmtiles"),
        "fonte": "osm",
    }


# ---------------------------------------------------------------- main

PASSI = ["confini", "ghsl"]


def passo(nome: str, f):
    try:
        return f()
    except Exception as e:  # noqa: BLE001 — un passo fallito non ferma gli altri
        log(nome, "errore", errore=str(e), traccia=traceback.format_exc()[-1500:])
        return None


def territori(comune, munic, r: dict) -> None:
    """GeoJSON dei territori (semplificato per il web) e indicatori per territorio."""
    import geopandas as gpd

    parti = [comune.assign(id="comune", nome="Comune di Venezia", tipo="comune")[["id", "nome", "tipo", "geometry"]]]
    if munic is not None:
        parti.append(munic.assign(tipo="municipalita")[["id", "nome", "tipo", "geometry"]])
    t = gpd.GeoDataFrame(__import__("pandas").concat(parti), crs=comune.crs)
    aree = t.to_crs(CRS_AREA).area / 1e6
    t["area_km2"] = aree.round(3).values
    web = t.to_crs("EPSG:4326")
    web["geometry"] = web.geometry.simplify(0.00008, preserve_topology=True)
    dst = STAGING / "data" / "territori.geojson"
    web.to_file(dst, driver="GeoJSON", COORDINATE_PRECISION=5)
    r["territori"] = "territori.geojson"

    indic: dict = {}
    for _, row in t.iterrows():
        tid = row["id"]
        voce: dict = {"nome": row["nome"], "tipo": row["tipo"], "area_km2": float(row["area_km2"])}
        if munic is not None and tid != "comune":
            mr = munic[munic["id"] == tid].iloc[0]
            voce["censimento_2021"] = {k: int(mr[k]) for k in ("POP21", "FAM21", "ABI21", "EDI21")}
        if r.get("ghsl_serie"):
            if tid == "comune":
                voce["ghsl"] = [{"anno": x["anno"], "natura": x["natura"], "edificato_m2": round(x["edificato_m2"]),
                                 "popolazione_stimata": round(x["popolazione_stimata"])} for x in r["ghsl_serie"]]
            else:
                voce["ghsl"] = [{"anno": x["anno"], "natura": x["natura"],
                                 "edificato_m2": round(x.get("edificato_m2_per_territorio", {}).get(tid, float("nan"))),
                                 "popolazione_stimata": round(x.get("popolazione_stimata_per_territorio", {}).get(tid, float("nan")))}
                                for x in r["ghsl_serie"]]
        if r.get("ccs_serie"):
            voce["ccs"] = {str(a): v.get(tid, {}) for a, v in r["ccs_serie"].items()}
        if tid == "comune" and r.get("ispra"):
            voce["ispra"] = r["ispra"]
        indic[tid] = voce
    (STAGING / "data" / "indicatori.json").write_text(json.dumps(indic, ensure_ascii=False, indent=1))
    r["indicatori"] = "indicatori.json"
    r.setdefault("fonti_extra", set()).update({"istat-confini", "istat-basi-2021"})
    if r.get("ispra"):
        r["fonti_extra"].add("ispra-consumo-suolo-2026")
    if r.get("ghsl_serie"):
        r["fonti_extra"].add("ghsl-pop")
    log("territori", "ok", territori=list(indic))


def main(argv: list[str]) -> int:
    from manifest_build import scrivi_manifest

    STAGING.mkdir(parents=True, exist_ok=True)
    if (STAGING / "data").exists():
        shutil.rmtree(STAGING / "data")
    (STAGING / "data").mkdir(parents=True)
    risultati: dict = {}
    try:
        comune = confine_comune()
        risultati["comune"] = comune
    except Exception as e:  # noqa: BLE001
        log("confine_comune", "errore", errore=str(e), traccia=traceback.format_exc()[-1500:])
        comune = None
    munic = None
    if comune is not None:
        munic = passo("municipalita", lambda: municipalita(comune))
        info = passo("ghsl", lambda: ghsl(comune, munic))
        if info:
            risultati["ghsl_serie"] = info["serie"]
            risultati["ghsl_istanti"] = passo("tile_ghsl", lambda: tile_ghsl(info))
        passo("ghsl_age", lambda: ghsl_age(comune))
        if munic is not None:
            risultati["ccs_serie"] = passo("ccs", lambda: ccs(comune, munic))
            if risultati["ccs_serie"]:
                risultati["ccs_istanti"] = passo("tile_ccs", tile_ccs)
    risultati["ispra"] = passo("ispra", ispra)
    if comune is not None:
        passo("territori", lambda: territori(comune, munic, risultati))
    try:
        risultati["basemap"] = basemap()
        risultati.setdefault("fonti_extra", set()).add("osm")
    except Exception as e:  # noqa: BLE001
        log("basemap", "errore", errore=str(e), traccia=traceback.format_exc()[-1500:])
    scrivi_manifest(risultati, log)
    VALIDATION.mkdir(parents=True, exist_ok=True)
    (VALIDATION / "process-log.json").write_text(json.dumps(
        {"eseguito_il": datetime.now(timezone.utc).isoformat(), "passi": LOG}, indent=1, ensure_ascii=False))
    errori = [r for r in LOG if r["esito"] == "errore"]
    print(f"elaborazione: {len(LOG) - len(errori)} passi riusciti, {len(errori)} errori")
    return 0
