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


def _asc_venezia(zip_path: Path, livello_shp: str | None = None):
    """Estrae le aree subcomunali di Venezia da un archivio Istat (struttura verificata a runtime)."""
    import geopandas as gpd

    shp = livello_shp or membro(zip_path, ".shp", contiene="1")
    g = gpd.read_file(f"/vsizip/{zip_path}/{shp}", encoding="UTF-8")
    col_com = next(c for c in g.columns if c.upper() in ("PRO_COM", "PRO_COM_T", "COD_COM"))
    col_cod = next(c for c in g.columns if c.upper().startswith("COD_ASC") and not c.upper().endswith("_T"))
    col_nom = next(c for c in g.columns if c.upper().startswith("DEN_ASC") or c.upper().startswith("NOME_ASC"))
    import pandas as pd

    codici = pd.to_numeric(g[col_com], errors="coerce")
    v = g[codici == int(ISTAT_COMUNE_VENEZIA)].copy()
    if v.empty:
        comuni = sorted({int(c) for c in codici.dropna().unique()})
        raise LookupError(f"Venezia ({ISTAT_COMUNE_VENEZIA}) assente in {shp}: {len(comuni)} comuni presenti, "
                          f"es. {comuni[:15]}; campi {list(g.columns)}")
    v["id"] = "m" + v[col_cod].astype(int).astype(str)
    v["nome"] = v[col_nom].astype(str).str.strip()
    return v, {"shp": shp, "campi": list(g.columns), "crs": str(g.crs)}


# Composizione delle municipalità (dal 2005) per quartieri 1997–2005, secondo la legenda ufficiale
# «Comune di Venezia – Circoscrizioni territoriali» (LEGENDA_municipalità_quartieri.ods, Servizio
# Statistica). Le chiavi sono parti distintive dei nomi Istat 2011 dei quartieri.
QUARTIERE_IN_MUNICIPALITA = {
    "San Marco": "m1", "Dorsoduro": "m1", "Murano": "m1", "Burano": "m1",
    "Lido": "m2", "Pellestrina": "m2",
    "Favaro": "m3",
    "Carpenedo": "m4", "Mestre Centro": "m4",
    "Cipressina": "m5", "Chirignago": "m5",
    "Marghera": "m6",
}


def _quartieri_in_municipalita(q):
    """Aggrega i 12 quartieri Istat 2011 nelle 6 municipalità secondo la legenda comunale."""
    def mappa(nome: str) -> str:
        trovati = {m for k, m in QUARTIERE_IN_MUNICIPALITA.items() if k.lower() in nome.lower()}
        if len(trovati) != 1:
            raise ValueError(f"quartiere non attribuibile in modo univoco: {nome!r} → {trovati}")
        return trovati.pop()

    q = q.copy()
    q["id_quartiere"] = q["id"]
    q["id"] = q["nome"].map(mappa)
    if set(q["id"]) != {f"m{i}" for i in range(1, 7)}:
        raise ValueError(f"la composizione non copre le 6 municipalità: {sorted(set(q['id']))}")
    composizione = q.groupby("id")["nome"].apply(list).to_dict()
    return q, composizione


def confini_municipalita(comune, munic) -> dict:
    """File dei confini delle municipalità richiesti dalla proprietaria (4/12/2026).

    2021 e 2011 da Istat (CC BY 4.0). Controlli: validità, aggregazione per municipalità,
    sovrapposizioni, lacune rispetto al confine comunale, confronto 2011–2021. Versione web
    semplificata con topologia condivisa (nessuna sovrapposizione o fessura introdotta).
    """
    import hashlib
    import itertools

    import geopandas as gpd
    import topojson

    out = STAGING / "data" / "confini"
    out.mkdir(parents=True, exist_ok=True)
    meta: dict = {"generato_il": datetime.now(timezone.utc).isoformat(timespec="seconds"), "versioni": {}}
    versioni = {}

    z21 = RAW / "istat-basi-2021" / "ASC_21.zip"
    m21, info21 = _asc_venezia(z21, "ASC_Liv_1_2021.shp")
    versioni["2021"] = (m21, info21, z21)
    z11 = RAW / "istat-basi-2011" / "ASC2011_WGS84.zip"
    if z11.exists():
        try:
            m11, info11 = _asc_venezia(z11, membro(z11, ".shp", contiene="Italia/"))
            versioni["2011"] = (m11, info11, z11)
        except Exception as e:  # noqa: BLE001 — il 2011 è un confronto: la sua assenza non blocca il 2021
            log("confini_municipalita", "avviso", anno=2011, errore=str(e))
            meta["versioni"]["2011"] = {"stato": "non disponibile", "motivo": str(e)[:500]}

    c_area = comune.to_crs(CRS_AREA)
    area_c = float(c_area.area.sum())
    geoms_eq = {}
    for anno, (g, info, z) in list(versioni.items()):
        g["geometry"] = g.geometry.make_valid()
        # aggregazione delle parti multiple della stessa municipalità (isole ed enclave preservate)
        g = g.dissolve(by="id", aggfunc={"nome": "first"}).reset_index()
        g["geometry"] = g.geometry.make_valid()
        if anno == "2011" and len(g) == 12:
            # Istat 2011 per Venezia pubblica i 12 quartieri: si salvano e si aggregano in municipalità
            qq = g.copy()
            qq["id"] = "q" + qq["id"].str.removeprefix("m")  # numerazione comunale dei quartieri (1–13)
            qq["area_amministrativa_km2"] = (qq.to_crs(CRS_AREA).area / 1e6).round(4).values
            qq.to_crs("EPSG:4326")[["id", "nome", "area_amministrativa_km2", "geometry"]].to_file(
                out / "quartieri_venezia_2011.geojson", driver="GeoJSON", COORDINATE_PRECISION=7)
            q2, composizione = _quartieri_in_municipalita(g)
            nomi21 = dict(zip(munic["id"], munic["nome"]))
            g = q2.dissolve(by="id").reset_index()[["id", "geometry"]]
            g["nome"] = g["id"].map(nomi21)
            g["geometry"] = g.geometry.make_valid()
            meta["quartieri_2011"] = {
                "file": "quartieri_venezia_2011.geojson",
                "nota": "Istat ASC 2011 per Venezia: 12 quartieri della delimitazione 1997–2005",
                "composizione_municipalita": composizione,
                "fonte_composizione": "Comune di Venezia, Servizio Statistica: legenda «Circoscrizioni territoriali» (LEGENDA_municipalità_quartieri.ods)",
            }
            log("confini_municipalita", "ok", anno=2011, quartieri=12, composizione=composizione)
        if len(g) != 6:
            if anno == "2021":
                raise ValueError(f"{anno}: attese 6 municipalità, trovate {len(g)}")
            log("confini_municipalita", "avviso", anno=anno, trovate=len(g), nomi=list(g["nome"]))
            meta["versioni"][anno] = {"stato": "scartato", "motivo": f"trovate {len(g)} aree invece di 6",
                                      "aree": list(g["nome"])}
            del versioni[anno]
            continue
        ga = g.to_crs(CRS_AREA)
        sovrapp = sum(a.intersection(b).area for a, b in itertools.combinations(ga.geometry, 2))
        unione = ga.union_all()
        lacune = float(c_area.geometry.iloc[0].difference(unione).area)
        eccedenze = float(unione.difference(c_area.geometry.iloc[0]).area)
        ga["area_km2"] = (ga.area / 1e6).round(4)
        g["area_amministrativa_km2"] = ga["area_km2"].values
        g["parti"] = [len(x.geoms) if x.geom_type == "MultiPolygon" else 1 for x in g.geometry]
        geoms_eq[anno] = ga
        dst = out / f"municipalita_venezia_{anno}.geojson"
        g.to_crs("EPSG:4326")[["id", "nome", "area_amministrativa_km2", "parti", "geometry"]].to_file(
            dst, driver="GeoJSON", COORDINATE_PRECISION=7)
        meta["versioni"][anno] = {
            "fonte": "Istat, basi territoriali — aree subcomunali (livello 1)" if anno == "2021" else
                     "Istat, aree subcomunali 2011 (12 quartieri) aggregate in municipalità secondo la legenda comunale",
            "licenza": "CC BY 4.0", "attribuzione": "Fonte: Istat",
            "archivio": z.name, "sha256_archivio": hashlib.sha256(z.read_bytes()).hexdigest(),
            "shapefile": info["shp"], "crs_originale": info["crs"], "campi_originali": info["campi"],
            "file": dst.name, "precisione": "coordinate originali riproiettate in EPSG:4326, 7 decimali",
            "municipalita": [{"id": r.id, "nome": r.nome, "area_amministrativa_km2": float(r.area_amministrativa_km2),
                              "parti": int(r.parti)} for r in g.itertuples()],
            "controlli": {
                "geometrie_valide": bool(g.is_valid.all()),
                "sovrapposizioni_m2": round(sovrapp, 1),
                "lacune_rispetto_al_comune_2026_m2": round(lacune, 1),
                "eccedenze_rispetto_al_comune_2026_m2": round(eccedenze, 1),
                "copertura_del_comune_pct": round((1 - lacune / area_c) * 100, 4),
            },
        }
        log("confini_municipalita", "ok", anno=anno, **meta["versioni"][anno]["controlli"])

    if "2011" in geoms_eq:
        confronto = {}
        a, b = geoms_eq["2011"].set_index("id"), geoms_eq["2021"].set_index("id")
        for tid in b.index:
            if tid in a.index:
                diff = a.loc[tid].geometry.symmetric_difference(b.loc[tid].geometry).area
                confronto[tid] = {"differenza_simmetrica_m2": round(float(diff), 1),
                                  "pct_dell_area_2021": round(float(diff / b.loc[tid].geometry.area * 100), 4)}
        meta["confronto_2011_2021"] = confronto
        log("confini_municipalita", "confronto", **confronto)

    # versione web: semplificazione topologica (bordi condivisi semplificati una sola volta)
    g21 = gpd.read_file(out / "municipalita_venezia_2021.geojson")
    web = topojson.Topology(g21, prequantize=False).toposimplify(0.00008).to_gdf()
    web.crs = "EPSG:4326"
    web = web.set_geometry(web.geometry.make_valid())
    ratio = (web.to_crs(CRS_AREA).area.values / g21.to_crs(CRS_AREA).area.values)
    web.to_file(out / "municipalita_venezia_web.geojson", driver="GeoJSON", COORDINATE_PRECISION=5)
    meta["web"] = {"file": "municipalita_venezia_web.geojson", "metodo": "toposimplify 0,00008° (~7 m), topologia condivisa",
                   "scarto_area_max_pct": round(float(abs(ratio - 1).max() * 100), 4),
                   "uso": "solo visualizzazione; i calcoli usano la versione ad alta precisione"}
    (out / "municipalita_venezia_metadata.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False))
    return meta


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
                # la colonna «id» è trattata come FID da GDAL: si usa «tid»
                mm = munic.to_crs(MOLLWEIDE).assign(tid=munic["id"].values)
                st = exact_extract(str(dst), mm, ["sum"], include_cols=["tid"], output="pandas")
                riga[f"{chiave}_per_territorio"] = {r["tid"]: float(r["sum"]) for _, r in st.iterrows()}
                somma = sum(riga[f"{chiave}_per_territorio"].values())
                if abs(somma - riga[chiave]) > max(1.0, 0.001 * riga[chiave]):
                    raise ValueError(f"{prodotto} {anno}: somma municipalità {somma:.0f} ≠ comune {riga[chiave]:.0f}")
        serie.append(riga)
        log("ghsl", "ok", anno=anno, edificato_ha=round(riga["edificato_m2"] / 1e4, 1),
            pop=round(riga["popolazione_stimata"]))
    (out / "serie_comune.json").write_text(json.dumps(serie, indent=1))
    return {"serie": serie, "finestra_moll": finestra}


def griglia_ghsl(comune) -> dict:
    """Griglia GHSL per la misura di aree disegnate dall'utente (metodo del centro della cella).

    Pubblica, per le epoche osservate e per il 2020 (interpolato, dichiarato), la superficie
    edificata di ogni cella da 100 m il cui centro cade nel Comune; le altre celle valgono 65535
    (nessun dato). Formato: uint16 little-endian, epoche in sequenza, righe dall'alto, compresso
    gzip. Il JSON descrive la griglia in Mollweide (ESRI:54009) e contiene punti di controllo per
    verificare nel browser la proiezione usata per le aree disegnate.
    """
    import gzip

    import numpy as np
    import rasterio
    from pyproj import Transformer
    from rasterio.features import geometry_mask

    from sources import GHSL_NATURA

    epoche = [1975, 1990, 2000, 2020]
    ve_moll = comune.to_crs(MOLLWEIDE)
    with rasterio.open(PROCESSED / "ghsl" / f"built_s_{epoche[0]}.tif") as s:
        transform, h, w = s.transform, s.height, s.width
    # una cella è nel Comune se il suo centro è nel poligono (all_touched=False)
    dentro = ~geometry_mask(ve_moll.geometry, out_shape=(h, w), transform=transform, all_touched=False)
    righe = np.where(dentro.any(axis=1))[0]
    col = np.where(dentro.any(axis=0))[0]
    r0, r1, c0, c1 = int(righe[0]), int(righe[-1]) + 1, int(col[0]), int(col[-1]) + 1
    blocchi = []
    for anno in epoche:
        with rasterio.open(PROCESSED / "ghsl" / f"built_s_{anno}.tif") as s:
            a = s.read(1).astype("float64")
            nd = s.nodata
        v = np.where((a == nd) | ~dentro, 65535, np.clip(np.rint(a), 0, 10000)) if nd is not None else \
            np.where(~dentro, 65535, np.clip(np.rint(a), 0, 10000))
        blocchi.append(v[r0:r1, c0:c1].astype("<u2"))
    x0 = transform.c + c0 * transform.a
    y0 = transform.f + r0 * transform.e
    dati = np.stack(blocchi).tobytes()
    dst = STAGING / "data" / "ghsl"
    dst.mkdir(parents=True, exist_ok=True)
    (dst / "griglia_edificato.u16z").write_bytes(gzip.compress(dati, 9))
    tr = Transformer.from_crs("EPSG:4326", MOLLWEIDE, always_xy=True)
    controllo = []
    for lng, lat in ((12.10, 45.20), (12.34, 45.44), (12.60, 45.62), (12.24, 45.49)):
        x, y = tr.transform(lng, lat)
        controllo.append([lng, lat, round(x, 3), round(y, 3)])
    meta = {
        "crs": "ESRI:54009", "x0": x0, "y0": y0, "cella_m": transform.a,
        "larghezza": c1 - c0, "altezza": r1 - r0, "epoche": epoche,
        "natura": {str(a): GHSL_NATURA[a] for a in epoche},
        "nessun_dato": 65535, "unita": "m² edificati per cella", "file": "ghsl/griglia_edificato.u16z",
        "metodo": "centro della cella", "controllo": controllo,
        "fonte": "GHS-BUILT-S R2023A, European Commission JRC (CC BY 4.0)",
    }
    (dst / "griglia_edificato.json").write_text(json.dumps(meta, indent=1))
    log("griglia_ghsl", "ok", celle=int(dentro.sum()), kb=round(len(gzip.compress(dati, 9)) / 1e3))
    return meta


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


def immagini_home(comune, munic) -> list[dict]:
    """Immagini statiche per l'apertura della homepage: superficie edificata GHSL in epoche diverse.

    Stessa inquadratura, stessa scala cromatica della mappa, confini reali: nessuna transizione
    inventata tra le date (il crossfade avviene nel browser ed è dichiarato come tale).
    """
    import numpy as np
    import rasterio
    from PIL import Image
    from rasterio.features import rasterize
    from rasterio.transform import from_bounds
    from rasterio.warp import Resampling, reproject, transform_bounds

    from sources import GHSL_NATURA

    W, H = 1600, 1200
    # inquadratura sul Comune in Web Mercator, con proporzioni 4:3
    b = transform_bounds("EPSG:4326", "EPSG:3857", 12.16, 45.20, 12.62, 45.58)
    cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    half_w = max(b[2] - b[0], (b[3] - b[1]) * W / H) / 2 * 1.04
    half_h = half_w * H / W
    t = from_bounds(cx - half_w, cy - half_h, cx + half_w, cy + half_h, W, H)
    bordi = [g.boundary for g in comune.to_crs("EPSG:3857").geometry]
    if munic is not None:
        bordi += [g.boundary for g in munic.to_crs("EPSG:3857").geometry]
    linee = rasterize([(g, 1) for g in bordi], out_shape=(H, W), transform=t, all_touched=True, dtype="uint8")
    out_dir = STAGING / "data" / "home"
    out_dir.mkdir(parents=True, exist_ok=True)
    risultati = []
    for anno in (1975, 1990, 2000, 2020):
        with rasterio.open(PROCESSED / "ghsl" / f"built_s_{anno}.tif") as s:
            dst = np.full((H, W), -1.0, dtype="float32")
            reproject(rasterio.band(s, 1), dst, dst_transform=t, dst_crs="EPSG:3857",
                      resampling=Resampling.nearest, dst_nodata=-1.0)
        q = dst / 10000.0
        img = np.zeros((H, W, 4), dtype=np.uint8)
        img[...] = (21, 28, 32, 255)
        for lo, hi, col in GHSL_CLASSI:
            if col is None:
                continue
            m = (q >= lo) & (q < hi)
            img[m, :3] = [int(col[i:i + 2], 16) for i in (1, 3, 5)]
        img[linee == 1, :3] = (155, 200, 195)
        nome = f"edificato_{anno}.png"
        Image.fromarray(img, "RGBA").convert("RGB").quantize(colors=16).save(out_dir / nome, optimize=True)
        risultati.append({"anno": anno, "natura": GHSL_NATURA[anno], "file": f"home/{nome}"})
    (out_dir / "sequenza.json").write_text(json.dumps(risultati, indent=1))
    log("immagini_home", "ok", immagini=len(risultati))
    return risultati


AGE_CLASSI = [  # (codice, etichetta, colore): dal più antico (scuro, freddo) al più recente (chiaro, caldo)
    (1, "prima del 1975", "#2a3d47"),
    (2, "1975–1980", "#34505a"),
    (3, "1980–1985", "#3f636a"),
    (4, "1985–1990", "#4d7676"),
    (5, "1990–1995", "#61897e"),
    (6, "1995–2000", "#7a9a82"),
    (7, "2000–2005", "#98a983"),
    (8, "2005–2010", "#b7b47f"),
    (9, "2010–2015", "#d4bb7a"),
    (10, "2015–2020", "#efd9a8"),
]


def tile_ghsl_age() -> dict:
    dst = STAGING / "data" / "ghsl" / "epoca_costruito.pmtiles"
    classi = [(c, c + 1, col) for c, _, col in AGE_CLASSI]
    raster_a_pmtiles(PROCESSED / "ghsl" / "age_1975_2020.tif", dst, classi, scala=1, maxzoom=13)
    log("tile_ghsl_age", "ok", mb=round(dst.stat().st_size / 1e6, 2))
    return {
        "id": "epoca-costruito",
        "titolo": "Epoca del costruito",
        "descrizione": (
            "Per ogni cella di 1 ettaro, il quinquennio in cui la superficie edificata ha raggiunto per la prima volta "
            "la metà di quella del 2020 (GHS-AGE). Indica quando è cresciuto il tessuto edilizio di una zona, non l'anno "
            "di costruzione dei singoli edifici: il centro storico ricade per intero in «prima del 1975»."
        ),
        "gruppo": "costruito",
        "tipo": "raster-dati",
        "codifica": "classe GHS-AGE 1–10",
        "fonti": ["ghsl-age"],
        "istanti": [{"anno": 2020, "etichetta": "1975–2020", "natura": "stima",
                     "sorgente": "ghsl/epoca_costruito.pmtiles", "risoluzione_m": 100}],
        "legenda": {"tipo": "classi", "titolo": "Quinquennio in cui la cella raggiunge metà dell'edificato 2020",
                    "classi": [{"valore": c, "etichetta": e, "colore": col} for c, e, col in AGE_CLASSI]},
        "confronto_pixel": False,
        "bounds": [12.17, 45.18, 12.60, 45.58],
        "minzoom": 8,
        "maxzoom": 13,
        "attribuzione": "GHS-AGE R2025A, European Commission JRC (CC BY 4.0)",
    }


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
        import geopandas as gpd

        geojson = PROCESSED / "ccs" / f"ccs_{anno}.geojsonl"
        gpd.read_file(src).to_crs("EPSG:4326").to_file(geojson, driver="GeoJSONSeq", COORDINATE_PRECISION=6)
        dst = STAGING / "data" / "ccs" / f"ccs_{anno}.pmtiles"
        dst.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["tippecanoe", "-o", str(dst), "--force", "-l", "ccs", "-Z8", "-z15",
                        "--no-tile-size-limit", "--coalesce-densest-as-needed", "--detect-shared-borders",
                        "--simplification=2", "-y", "l1", "-y", "cod", "-y", "descr", "-q", str(geojson)], check=True)
        geojson.unlink()
        istanti.append({"anno": anno, "natura": "osservazione", "sorgente": f"ccs/ccs_{anno}.pmtiles",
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
    # L'edizione pubblica lo stock del solo ultimo anno. Per definizione ISPRA il consumo netto di un
    # periodo è la variazione dello stock: gli stock precedenti si ricavano sottraendo a ritroso i flussi
    # netti della stessa edizione (calcolo esatto, dichiarato in METHODOLOGY.md).
    ultimo = max(stock_ha)
    netti = {(f["da"], f["a"]): f["ettari"] for f in flussi if f["voce"] == "Incremento netto"}
    derivati = {}
    anno, valore = ultimo, stock_ha[ultimo]
    while True:
        periodo = next(((da, a) for (da, a) in netti if a == anno), None)
        if periodo is None:
            break
        valore = round(valore - netti[periodo], 2)
        anno = periodo[0]
        derivati[anno] = valore
    sup_ha = stock_ha[ultimo] / (stock_pct[ultimo] / 100) if stock_pct.get(ultimo) else None
    serie_ha = {**derivati, **stock_ha}
    serie_pct = {a: round(v / sup_ha * 100, 2) for a, v in serie_ha.items()} if sup_ha else {}
    log("ispra", "ok", nome=str(r["Nome_Comune"]), stock_pubblicato=stock_ha, anni_derivati=sorted(derivati),
        flussi=len(flussi), superficie_riferimento_ha=round(sup_ha, 1) if sup_ha else None)
    return {"stock_ettari": dict(sorted(serie_ha.items())), "stock_percentuale": dict(sorted(serie_pct.items())),
            "anni_pubblicati": sorted(stock_ha), "anni_derivati": sorted(derivati),
            "superficie_riferimento_ha": round(sup_ha, 2) if sup_ha else None, "flussi": flussi}


# ---------------------------------------------------------------- popolazione (anagrafe comunale)

def popolazione() -> dict:
    """Serie storica dei residenti per grandi zone (Comune di Venezia, file caricato a mano).

    La struttura del foglio viene verificata (intestazioni e quadratura delle zone col totale):
    se non corrisponde a quella attesa il passo fallisce invece di produrre numeri sbagliati.
    """
    import pandas as pd

    f = RAW / "cve-popolazione" / "A01_T01_ST_Pop_zone_1871_2025.ods"
    if not f.exists():
        raise FileNotFoundError("serie comunale non caricata in data/manual/cve-popolazione/")
    df = pd.read_excel(f, header=None, engine="odf")
    intest = [str(x).strip().upper() for x in df.iloc[1].tolist()]
    attese = {"CENTRO STORICO": "centro_storico", "ESTUARIO": "estuario", "TERRAFERMA": "terraferma",
              "TOTALE COMUNE": "totale"}
    colonne = {attese[h]: i for i, h in enumerate(intest) if h in attese}
    if len(colonne) != 4:
        raise ValueError(f"intestazioni inattese: {intest}")
    serie: dict[int, dict] = {}
    note: list[str] = []
    for _, r in df.iloc[3:].iterrows():
        a = r.iloc[0]
        if isinstance(a, (int, float)) and not pd.isna(a) and 1800 <= int(a) <= 2100:
            v = {k: int(r.iloc[i]) for k, i in colonne.items()}
            if v["centro_storico"] + v["estuario"] + v["terraferma"] != v["totale"]:
                # dal 1981 il totale include i senza fissa dimora: si registra lo scarto, non si corregge
                v["scarto_totale"] = v["totale"] - (v["centro_storico"] + v["estuario"] + v["terraferma"])
            serie[int(a)] = v
        elif isinstance(r.iloc[1], str) and str(r.iloc[0]).strip().endswith(")"):
            note.append(str(r.iloc[1]).strip())
    fonte = next((str(x) for x in df.iloc[:, 0].tolist() if str(x).startswith("Fonte")), "")
    log("popolazione", "ok", anni=f"{min(serie)}–{max(serie)}", n=len(serie), note=note,
        scarti={a: v["scarto_totale"] for a, v in serie.items() if "scarto_totale" in v})
    return {"serie": {str(a): v for a, v in sorted(serie.items())}, "note": note, "fonte": fonte,
            "titolo": str(df.iloc[0, 0])}


# ---------------------------------------------------------------- quartieri

def popolazione_quartieri() -> dict:
    """Residenti per quartiere 1997–2025 e per località Istat 2011 (2001–2025), anagrafe comunale."""
    import re

    import pandas as pd

    base = RAW / "cve-popolazione"
    q = pd.read_excel(base / "B02_T05_ST_Pop.res_quartieri_1997_2025.ods", header=None, engine="odf")
    anni = {}
    for j, h in enumerate(q.iloc[1].tolist()):
        m = re.search(r"31\.12\.(\d{4})", str(h))
        if m:
            anni[j] = int(m.group(1))
    if not anni or min(anni.values()) != 1997:
        raise ValueError(f"intestazioni quartieri inattese: {q.iloc[1].tolist()[:5]}")
    num = lambda v: int(v) if isinstance(v, (int, float)) and not pd.isna(v) else None  # «==»: non esistente
    quartieri: dict = {}
    for _, r in q.iloc[3:20].iterrows():
        n = r.iloc[0]
        if isinstance(n, (int, float)) and not pd.isna(n) and 1 <= int(n) <= 13:
            quartieri[f"q{int(n)}"] = {"nome_comunale": str(r.iloc[1]).strip(),
                                       "serie": {str(a): num(r.iloc[j]) for j, a in anni.items()}}
    note_q = [str(x).strip() for x in q.iloc[29:, 1].tolist() if isinstance(x, str)]

    loc = pd.read_excel(base / "B02_T05_ST_L_Località_2001-2025.ods", header=None, engine="odf")
    anni_l = {j: int(h) for j, h in enumerate(loc.iloc[1].tolist()) if isinstance(h, (int, float)) and not pd.isna(h) and 1990 < h < 2100}
    localita: dict = {}
    for _, r in loc.iloc[2:].iterrows():
        nq, cod, nome = r.iloc[1], r.iloc[3], r.iloc[4]
        if isinstance(nq, (int, float)) and not pd.isna(nq) and isinstance(nome, str):
            localita.setdefault(f"q{int(nq)}", []).append({
                "codice": int(cod), "nome": nome.strip(),
                "serie": {str(a): num(r.iloc[j]) for j, a in anni_l.items()}})
    note_l = [str(x).strip() for x in loc.iloc[:, 0].tolist() if isinstance(x, str) and len(x) > 60 and not x.startswith("COMUNE DI VENEZIA")]
    log("popolazione_quartieri", "ok", quartieri=len(quartieri), localita=sum(len(v) for v in localita.values()),
        anni=f"{min(anni.values())}–{max(anni.values())}")
    return {"quartieri": quartieri, "localita": localita, "note_quartieri": note_q, "note_localita": note_l,
            "fonte": "Comune di Venezia - Servizio Elettorale e Leva Militare, Statistica, su dati di Anagrafe comunale"}


def statistiche_quartieri(r: dict) -> dict | None:
    """GHSL e copertura del suolo sui 12 quartieri (geometrie Istat 2011, stessa delimitazione delle serie)."""
    import geopandas as gpd
    from exactextract import exact_extract

    from sources import GHSL_EPOCHE, GHSL_NATURA

    f = STAGING / "data" / "confini" / "quartieri_venezia_2011.geojson"
    if not f.exists():
        return None
    q = gpd.read_file(f)
    q = q.assign(tid=q["id"].values)
    out: dict = {k: {"nome": n, "area_km2": float(a), "ghsl": [], "ccs": {}}
                 for k, n, a in zip(q["id"], q["nome"], q["area_amministrativa_km2"])}
    qm = q.to_crs(MOLLWEIDE)
    for anno in GHSL_EPOCHE:
        st = exact_extract(str(PROCESSED / "ghsl" / f"built_s_{anno}.tif"), qm, ["sum"], include_cols=["tid"], output="pandas")
        for _, row in st.iterrows():
            out[row["tid"]]["ghsl"].append({"anno": anno, "natura": GHSL_NATURA[anno], "edificato_m2": round(float(row["sum"]))})
    qa = q.to_crs(CRS_AREA)[["tid", "geometry"]]
    from datasets import CCS_LAYERS

    for anno in CCS_LAYERS:
        g = gpd.read_file(PROCESSED / "ccs" / f"ccs_{anno}.gpkg")[["l1", "geometry"]].to_crs(CRS_AREA)
        x = gpd.overlay(g, qa, how="intersection", keep_geom_type=True)
        x["ha"] = x.area / 1e4
        for (tid, l1), v in x.groupby(["tid", "l1"])["ha"].sum().items():
            out[tid]["ccs"].setdefault(str(anno), {})[str(l1)] = round(float(v), 2)
    log("statistiche_quartieri", "ok", quartieri=len(out))
    return out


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

    req = urllib.request.Request("https://build-metadata.protomaps.dev/builds.json",
                                 headers={"User-Agent": "venezia-che-cambia-etl/0.1 (progetto civico)"})
    with urllib.request.urlopen(req, timeout=60) as r:  # noqa: S310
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


def topojson_semplifica(g):
    """Semplificazione con topologia condivisa (nessuna fessura tra poligoni adiacenti)."""
    import topojson

    w = topojson.Topology(g.to_crs("EPSG:4326"), prequantize=False).toposimplify(0.00008).to_gdf()
    w.crs = "EPSG:4326"
    return w.set_geometry(w.geometry.make_valid())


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
            # superficie amministrativa ≠ terre emerse: ripartizione secondo l'ultima carta di copertura
            ultimo = max(r["ccs_serie"])
            cl = r["ccs_serie"][ultimo].get(tid, {})
            voce["superfici"] = {
                "anno": int(ultimo),
                "fonte": "rv-ccs",
                "terre_km2": round(sum(cl.get(k, 0) for k in ("1", "2", "3")) / 100, 3),
                "zone_umide_km2": round(cl.get("4", 0) / 100, 3),
                "acque_km2": round(cl.get("5", 0) / 100, 3),
            }
        if tid == "comune" and r.get("ispra"):
            voce["ispra"] = r["ispra"]
        if tid == "comune" and r.get("popolazione"):
            voce["popolazione_anagrafe"] = r["popolazione"]
        indic[tid] = voce
    # quartieri (delimitazione 1997–2005, geometrie Istat 2011): solo dati misurati sui quartieri stessi
    sq, pq = r.get("stat_quartieri"), r.get("pop_quartieri")
    if sq:
        for tid, v in sq.items():
            voce = {"nome": v["nome"], "tipo": "quartiere", "area_km2": v["area_km2"], "ghsl": v["ghsl"], "ccs": v["ccs"]}
            if v["ccs"]:
                ultimo = max(v["ccs"])
                cl = v["ccs"][ultimo]
                voce["superfici"] = {"anno": int(ultimo), "fonte": "rv-ccs",
                                     "terre_km2": round(sum(cl.get(k, 0) for k in ("1", "2", "3")) / 100, 3),
                                     "zone_umide_km2": round(cl.get("4", 0) / 100, 3),
                                     "acque_km2": round(cl.get("5", 0) / 100, 3)}
            if pq and tid in pq["quartieri"]:
                voce["popolazione_quartiere"] = {**pq["quartieri"][tid], "note": pq["note_quartieri"], "fonte": pq["fonte"]}
                voce["localita"] = {"elenco": pq["localita"].get(tid, []), "note": pq["note_localita"]}
            # municipalità di appartenenza secondo la legenda comunale
            voce["municipalita"] = next((m for k, m in QUARTIERE_IN_MUNICIPALITA.items() if k.lower() in v["nome"].lower()), None)
            indic[tid] = voce
        quart = gpd.read_file(STAGING / "data" / "confini" / "quartieri_venezia_2011.geojson")
        quart = topojson_semplifica(quart)
        quart["tipo"] = "quartiere"
        quart["area_km2"] = quart["area_amministrativa_km2"]
        web_all = gpd.GeoDataFrame(__import__("pandas").concat([web, quart[["id", "nome", "tipo", "area_km2", "geometry"]]]),
                                   crs="EPSG:4326")
        web_all.to_file(dst, driver="GeoJSON", COORDINATE_PRECISION=5)
        r["fonti_extra"] = r.get("fonti_extra", set()) | {"istat-basi-2011"}
    (STAGING / "data" / "indicatori.json").write_text(json.dumps(indic, ensure_ascii=False, indent=1))
    r["indicatori"] = "indicatori.json"
    r.setdefault("fonti_extra", set()).update({"istat-confini", "istat-basi-2021"})
    if r.get("ispra"):
        r["fonti_extra"].add("ispra-consumo-suolo-2026")
    if r.get("ghsl_serie"):
        r["fonti_extra"].add("ghsl-pop")
    if r.get("popolazione"):
        r["fonti_extra"].add("cve-popolazione")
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
        if munic is not None:
            risultati["confini_meta"] = passo("confini_municipalita", lambda: confini_municipalita(comune, munic))
        info = passo("ghsl", lambda: ghsl(comune, munic))
        if info:
            risultati["ghsl_serie"] = info["serie"]
            risultati["ghsl_istanti"] = passo("tile_ghsl", lambda: tile_ghsl(info))
            if passo("griglia_ghsl", lambda: griglia_ghsl(comune)):
                risultati["griglia_ghsl"] = "ghsl/griglia_edificato.json"
        if passo("ghsl_age", lambda: ghsl_age(comune)) is not None:
            layer_age = passo("tile_ghsl_age", tile_ghsl_age)
            if layer_age:
                risultati.setdefault("layers_extra", []).append(layer_age)
        if info:
            passo("immagini_home", lambda: immagini_home(comune, munic))
        if munic is not None:
            risultati["ccs_serie"] = passo("ccs", lambda: ccs(comune, munic))
            if risultati["ccs_serie"]:
                risultati["ccs_istanti"] = passo("tile_ccs", tile_ccs)
    sat = passo("satellite", lambda: __import__("satellite").main(log))
    if sat:
        risultati["satellite"] = sat
    if comune is not None and munic is not None and risultati.get("ghsl_serie") and risultati.get("ccs_serie"):
        prodotti = passo("cambiamenti", lambda: __import__("cambiamenti").main(comune, munic, log))
        if prodotti:
            risultati["cambiamenti"] = "cambiamenti/indice.json"
        risultati["ispra"] = passo("ispra", ispra)
    risultati["popolazione"] = passo("popolazione", popolazione)
    risultati["pop_quartieri"] = passo("popolazione_quartieri", popolazione_quartieri)
    if risultati.get("ghsl_serie") and risultati.get("ccs_serie"):
        risultati["stat_quartieri"] = passo("statistiche_quartieri", lambda: statistiche_quartieri(risultati))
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
