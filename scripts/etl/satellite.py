"""Macchina del tempo satellitare: Landsat Collection 2 L2 (dal 1984) e Sentinel-2 L2A.

Fasi:
1. selezione — ricerca STAC (anonima) delle scene estive che contengono l'intero riquadro del
   Comune; per ogni candidata si legge la sola banda di qualità sulla finestra e si misura la
   nuvolosità reale nell'area; si sceglie la scena più pulita. Esito in satellite-scenes.json.
2. lettura — solo le bande rosso, verde, blu e solo la finestra del riquadro (COG, richieste Range).
3. resa — true color con la STESSA trasformazione fissa per tutti i sensori (nessuna
   equalizzazione per immagine, che altererebbe i confronti), nodata trasparente.
4. tile — PMTiles WebP per la mappa e immagini statiche per l'apertura della homepage.

Nessuna interpolazione temporale, nessun riempimento di nuvole: ogni istante è una scena reale,
con sensore, data e ora d'acquisizione dichiarati.
"""

from __future__ import annotations

import json
import os
import subprocess
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from config import MANIFESTS, PROCESSED, RAW, STAGING

UA = {"User-Agent": "venezia-che-cambia-etl/0.2 (progetto civico)", "Content-Type": "application/json"}
BBOX = (12.17, 45.18, 12.60, 45.58)  # riquadro del Comune (EPSG:4326)
PC_STAC = "https://planetarycomputer.microsoft.com/api/stac/v1"
PC_SAS = "https://planetarycomputer.microsoft.com/api/sas/v1/token/landsat-c2-l2"
ES_STAC = "https://earth-search.aws.element84.com/v1"

# Anni obiettivo (indicativi: si usa solo ciò che esiste ed è di qualità adeguata)
LANDSAT_ANNI = [1984, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025, 2026]
S2_ANNI = [2017, 2020, 2023, 2025, 2026]
STAGIONE = ("06-01", "08-31")  # estate: vegetazione e illuminazione confrontabili
STAGIONE_LARGA = ("05-15", "09-15")  # ripiego dichiarato quando l'estate non offre scene adeguate
# Ripieghi per gli anni obiettivo senza scene adeguate: si usa l'anno reale della scena trovata,
# mai l'anno obiettivo (la timeline mostra sempre la data vera).
RIPIEGHI = {1984: [1985, 1986], 2005: [2004, 2006, 2003], 2010: [2009, 2011, 2008]}
NUVOLE_MAX_SCENA = 30  # filtro grossolano sui metadati; la scelta vera è sulla finestra
NUVOLE_MAX_AREA = 2.0  # % massima di pixel nuvola/ombra nel riquadro per accettare una scena

# trasformazione fissa riflettanza → colore, uguale per tutti i sensori
STRETCH_MAX = 0.24
GAMMA = 1.45

os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
os.environ.setdefault("CPL_VSIL_CURL_ALLOWED_EXTENSIONS", ".tif,.TIF,.tiff")
os.environ.setdefault("GDAL_HTTP_MAX_RETRY", "4")
os.environ.setdefault("GDAL_HTTP_RETRY_DELAY", "2")
os.environ.setdefault("VSI_CACHE", "TRUE")


def _post(url: str, body: dict) -> dict:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=UA, method="POST")
    with urllib.request.urlopen(req, timeout=90) as r:  # noqa: S310
        return json.load(r)


def _get_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": UA["User-Agent"]})
    with urllib.request.urlopen(req, timeout=60) as r:  # noqa: S310
        return json.load(r)


_sas: dict = {}


def firma_pc(href: str) -> str:
    """Firma anonima (token SAS gratuito) per i blob del Planetary Computer."""
    if not _sas or _sas["scade"] < time.time() + 600:
        t = _get_json(PC_SAS)
        _sas["token"] = t["token"]
        try:
            _sas["scade"] = datetime.fromisoformat(t["msft:expiry"].replace("Z", "+00:00")).timestamp()
        except Exception:  # noqa: BLE001
            _sas["scade"] = time.time() + 1800
    return f"{href}{'&' if '?' in href else '?'}{_sas['token']}"


def _contiene_bbox(item: dict) -> bool:
    from shapely.geometry import box, shape

    return shape(item["geometry"]).buffer(-0.01).contains(box(*BBOX))


def cerca_landsat(anno: int, stagione: tuple[str, str] = STAGIONE) -> list[dict]:
    body = {
        "collections": ["landsat-c2-l2"],
        "bbox": list(BBOX),
        "datetime": f"{anno}-{stagione[0]}T00:00:00Z/{anno}-{stagione[1]}T23:59:59Z",
        "query": {"eo:cloud_cover": {"lt": NUVOLE_MAX_SCENA}},
        "limit": 100,
    }
    items = _post(f"{PC_STAC}/search", body).get("features", [])
    ok = []
    for it in items:
        p = it["properties"]
        piattaforma = p.get("platform", "")
        data = p["datetime"][:10]
        # Landsat 7 dopo il guasto dello Scan Line Corrector (31/5/2003): righe mancanti, escluso
        if piattaforma == "landsat-7" and data >= "2003-05-31":
            continue
        if piattaforma not in ("landsat-4", "landsat-5", "landsat-7", "landsat-8", "landsat-9"):
            continue
        if not _contiene_bbox(it):
            continue
        ok.append(it)
    return ok


def cerca_s2(anno: int, stagione: tuple[str, str] = STAGIONE) -> list[dict]:
    body = {
        "collections": ["sentinel-2-l2a"],
        "bbox": list(BBOX),
        "datetime": f"{anno}-{stagione[0]}T00:00:00Z/{anno}-{stagione[1]}T23:59:59Z",
        "query": {"eo:cloud_cover": {"lt": NUVOLE_MAX_SCENA}},
        "limit": 100,
    }
    items = _post(f"{ES_STAC}/search", body).get("features", [])
    return [it for it in items if _contiene_bbox(it)]


def _finestra(src, bbox=BBOX):
    from rasterio.warp import transform_bounds
    from rasterio.windows import from_bounds

    b = transform_bounds("EPSG:4326", src.crs, *bbox, densify_pts=21)
    return from_bounds(*b, transform=src.transform).round_offsets().round_lengths()


def nuvolosita_landsat(item: dict) -> float:
    """% di pixel nuvola, ombra di nuvola o cirro nel riquadro (banda QA_PIXEL)."""
    import numpy as np
    import rasterio

    href = firma_pc(item["assets"]["qa_pixel"]["href"])
    with rasterio.open(href) as s:
        qa = s.read(1, window=_finestra(s))
    valido = qa != 1  # bit 0 = fill
    nuv = ((qa >> 1) & 1) | ((qa >> 2) & 1) | ((qa >> 3) & 1) | ((qa >> 4) & 1)
    if valido.sum() < 0.995 * qa.size:
        return 100.0  # la scena non copre interamente il riquadro
    return float(nuv[valido].mean() * 100)


def nuvolosita_s2(item: dict) -> float:
    """% di pixel nuvola (classi SCL 8, 9, 10) e ombra (3) nel riquadro."""
    import numpy as np
    import rasterio

    with rasterio.open(item["assets"]["scl"]["href"]) as s:
        scl = s.read(1, window=_finestra(s))
    valido = scl != 0
    if valido.sum() < 0.995 * scl.size:
        return 100.0
    return float(np.isin(scl[valido], [3, 8, 9, 10]).mean() * 100)


def seleziona(cache: dict) -> dict:
    """Sceglie per ogni anno la scena estiva più pulita nel riquadro. Riusa le scelte già fatte."""
    scelte = dict(cache)
    for sensore, anni, cerca, nuv in (
        ("landsat", LANDSAT_ANNI, cerca_landsat, nuvolosita_landsat),
        ("sentinel-2", S2_ANNI, cerca_s2, nuvolosita_s2),
    ):
        for obiettivo in anni:
            chiave_ob = f"{sensore}:{obiettivo}"
            if chiave_ob in scelte and (scelte[chiave_ob].get("id") or scelte[chiave_ob].get("sostituita_da")):
                continue
            tentativi = [(obiettivo, STAGIONE), (obiettivo, STAGIONE_LARGA)]
            if sensore == "landsat":
                tentativi += [(a, STAGIONE) for a in RIPIEGHI.get(obiettivo, [])]
                tentativi += [(a, STAGIONE_LARGA) for a in RIPIEGHI.get(obiettivo, [])]
            trovato = None
            n_cand = 0
            for anno, stagione in tentativi:
                if f"{sensore}:{anno}" in scelte and scelte[f"{sensore}:{anno}"].get("id") and anno != obiettivo:
                    break  # anno di ripiego già presente nella sequenza: non lo si duplica
                try:
                    cand = cerca(anno, stagione)
                except Exception as e:  # noqa: BLE001
                    print(f"  {sensore}:{anno} ricerca: {e}", flush=True)
                    continue
                n_cand += len(cand)
                # prima i metadati più promettenti, poi la misura reale (al massimo 6 letture)
                cand.sort(key=lambda it: it["properties"].get("eo:cloud_cover", 100))
                misure = []
                for it in cand[:6]:
                    try:
                        misure.append((nuv(it), it))
                    except Exception as e:  # noqa: BLE001
                        print(f"  {sensore}:{anno} {it['id']}: {e}", flush=True)
                misure.sort(key=lambda x: x[0])
                if misure and misure[0][0] <= NUVOLE_MAX_AREA:
                    trovato = (anno, stagione, misure[0], len(cand))
                    break
            if trovato is None:
                scelte[chiave_ob] = {"esito": "nessuna scena adeguata", "candidate": n_cand,
                                     "tentativi": [f"{a} {st[0]}–{st[1]}" for a, st in tentativi]}
                print(f"{chiave_ob}: nessuna scena adeguata ({n_cand} candidate in tutti i tentativi)", flush=True)
                continue
            anno, stagione, misure0, n = trovato
            chiave = f"{sensore}:{anno}"
            if anno != obiettivo:
                scelte[chiave_ob] = {"esito": "sostituita", "sostituita_da": chiave}
            cand = [None] * n
            misure = [misure0]
            pct, it = misure[0]
            p = it["properties"]
            scelte[chiave] = {
                "esito": "scelta",
                "id": it["id"],
                "sensore": sensore,
                "piattaforma": p.get("platform"),
                "strumento": ",".join(p.get("instruments", [])) if isinstance(p.get("instruments"), list) else p.get("instruments"),
                "datetime": p["datetime"],
                "nuvolosita_scena_pct": p.get("eo:cloud_cover"),
                "nuvolosita_area_pct": round(pct, 3),
                "candidate": len(cand),
                "obiettivo": obiettivo,
                "stagione": f"{stagione[0]}–{stagione[1]}",
                "assets": {k: it["assets"][k]["href"] for k in ("red", "green", "blue") if k in it["assets"]},
                "processing_baseline": p.get("s2:processing_baseline"),
                "boa_offset_applied": p.get("earthsearch:boa_offset_applied"),
                "tile": p.get("s2:mgrs_tile") or p.get("grid:code") or
                        (f"{p.get('landsat:wrs_path')}/{p.get('landsat:wrs_row')}" if p.get("landsat:wrs_path") else None),
            }
            print(f"{chiave}: {it['id']} {p['datetime'][:16]} nuvole area {pct:.2f}%", flush=True)
    return scelte


def _riflettanza(scelta: dict, banda: str, ref_shape=None):
    """Legge una banda sulla finestra e la converte in riflettanza di superficie (0–1)."""
    import numpy as np
    import rasterio
    from rasterio.enums import Resampling

    href = scelta["assets"][banda]
    if scelta["sensore"] == "landsat":
        href = firma_pc(href)
    with rasterio.open(href) as s:
        win = _finestra(s)
        out_shape = ref_shape or (int(win.height), int(win.width))
        dn = s.read(1, window=win, out_shape=out_shape, resampling=Resampling.bilinear,
                    masked=False).astype("float32")
        transform = s.window_transform(win)
        if ref_shape:
            transform = transform * transform.scale(win.width / out_shape[1], win.height / out_shape[0])
        crs = s.crs
    nodata = dn == 0
    if scelta["sensore"] == "landsat":
        refl = dn * 2.75e-5 - 0.2  # Collection 2 Level-2, fattori di scala USGS
    else:
        offset = 0.0
        pb = scelta.get("processing_baseline")
        try:
            pb_num = float(pb) if pb is not None else 0.0
        except ValueError:
            pb_num = 0.0
        if pb_num >= 4.0 and not scelta.get("boa_offset_applied"):
            offset = 1000.0  # BOA_ADD_OFFSET dalle baseline 04.00 (gennaio 2022)
        refl = (dn - offset) / 10000.0
    refl[nodata] = np.nan
    return refl, transform, crs


def rendi(scelta: dict, dst: Path) -> dict:
    """True color con trasformazione fissa; scrive GeoTIFF RGBA nel CRS nativo della scena."""
    import numpy as np
    import rasterio

    r, transform, crs = _riflettanza(scelta, "red")
    g, _, _ = _riflettanza(scelta, "green", r.shape)
    b, _, _ = _riflettanza(scelta, "blue", r.shape)
    valido = np.isfinite(r) & np.isfinite(g) & np.isfinite(b)
    rgba = np.zeros((4, *r.shape), dtype=np.uint8)
    for i, x in enumerate((r, g, b)):
        v = np.clip(np.nan_to_num(x, nan=0.0) / STRETCH_MAX, 0, 1) ** (1 / GAMMA)
        rgba[i] = (v * 255).round().astype(np.uint8)
    rgba[3] = np.where(valido, 255, 0).astype(np.uint8)
    dst.parent.mkdir(parents=True, exist_ok=True)
    prof = {"driver": "GTiff", "height": r.shape[0], "width": r.shape[1], "count": 4, "dtype": "uint8",
            "crs": crs, "transform": transform, "photometric": "RGB", "alpha": "YES", "compress": "deflate"}
    with rasterio.open(dst, "w", **prof) as d:
        d.write(rgba)
    return {"pixel": int(r.size), "validi_pct": round(float(valido.mean() * 100), 3),
            "risoluzione_m": round(abs(transform.a), 1)}


def tile(src: Path, dst: Path, maxzoom: int) -> None:
    if dst.exists():
        dst.unlink()
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["rio", "pmtiles", str(src), str(dst), "--format", "WEBP", "--rgba", "--resampling", "bilinear",
                    "--tile-size", "512", "--zoom-levels", f"8..{maxzoom}", "--silent", "-j", "2"], check=True)


# Inquadrature delle immagini statiche (lon_min, lat_min, lon_max, lat_max, larghezza, altezza)
INQUADRATURE = {
    "": (12.16, 45.20, 12.62, 45.58, 1600, 1200),          # intero Comune
    "_ampia": (12.195, 45.355, 12.525, 45.53, 2400, 1500),    # apertura su schermi larghi
    "_verticale": (12.215, 45.30, 12.45, 45.53, 1200, 1800),  # apertura su telefono
}


def immagine_home(src: Path, dst: Path, inquadratura: str = "") -> None:
    """Immagine statica per l'apertura: stessa inquadratura per tutti gli anni (EPSG:3857)."""
    import numpy as np
    import rasterio
    from PIL import Image
    from rasterio.transform import from_bounds
    from rasterio.warp import Resampling, reproject, transform_bounds

    lo0, la0, lo1, la1, W, H = INQUADRATURE[inquadratura]
    b = transform_bounds("EPSG:4326", "EPSG:3857", lo0, la0, lo1, la1)
    cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    half_w = max(b[2] - b[0], (b[3] - b[1]) * W / H) / 2 * (1.04 if not inquadratura else 1.0)
    half_h = half_w * H / W
    t = from_bounds(cx - half_w, cy - half_h, cx + half_w, cy + half_h, W, H)
    out = np.zeros((4, H, W), dtype=np.uint8)
    with rasterio.open(src) as s:
        for i in range(4):
            reproject(rasterio.band(s, i + 1), out[i], dst_transform=t, dst_crs="EPSG:3857",
                      resampling=Resampling.bilinear)
    rgb = np.moveaxis(out[:3], 0, -1)
    bg = np.array([10, 42, 48], dtype=np.uint8)
    a = (out[3] / 255.0)[..., None]
    img = (rgb * a + bg * (1 - a)).astype(np.uint8)
    dst.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(img, "RGB").save(dst, "WEBP", quality=78, method=6)


NOMI = {
    "landsat-4": "Landsat 4 TM", "landsat-5": "Landsat 5 TM", "landsat-7": "Landsat 7 ETM+",
    "landsat-8": "Landsat 8 OLI", "landsat-9": "Landsat 9 OLI-2",
    "sentinel-2a": "Sentinel-2A MSI", "sentinel-2b": "Sentinel-2B MSI", "sentinel-2c": "Sentinel-2C MSI",
}


def main(log) -> dict:
    """Esegue selezione, lettura, resa e tile. Restituisce i layer per il manifest."""
    reg = MANIFESTS / "satellite-scenes.json"
    cache = json.loads(reg.read_text()) if reg.exists() else {}
    scelte = seleziona(cache)
    reg.write_text(json.dumps(scelte, indent=1, ensure_ascii=False))
    log("satellite_selezione", "ok",
        scelte={k: f"{v.get('piattaforma')} {v.get('datetime', '')[:10]} nuvole {v.get('nuvolosita_area_pct')}%"
                for k, v in scelte.items() if v.get("esito") == "scelta"},
        escluse={k: v.get("esito") for k, v in scelte.items() if v.get("esito") != "scelta"})

    istanti: dict[str, list[dict]] = {"landsat": [], "sentinel-2": []}
    home: list[dict] = []
    grezzi = RAW / "satellite"
    anni_ls = sorted(int(k.split(":")[1]) for k, v in scelte.items() if k.startswith("landsat") and v.get("esito") == "scelta")
    home_ls = {min(anni_ls, key=lambda a: abs(a - t)) for t in (1984, 2000, 2015)} if anni_ls else set()
    for chiave, sc in sorted(scelte.items(), key=lambda kv: (kv[0].split(":")[0], int(kv[0].split(":")[1]))):
        if sc.get("esito") != "scelta":
            continue
        sensore, anno = chiave.split(":")
        tif = grezzi / f"{sensore}_{anno}_{sc['id']}.tif"
        if not tif.exists():
            info = rendi(sc, tif)
            log("satellite_resa", "ok", scena=sc["id"], **info)
        maxz = 13 if sensore == "landsat" else 14
        pm = STAGING / "data" / "satellite" / f"{sensore}_{anno}.pmtiles"
        tile(tif, pm, maxz)
        dt = datetime.fromisoformat(sc["datetime"].replace("Z", "+00:00")).astimezone(timezone.utc)
        nome = NOMI.get(str(sc.get("piattaforma", "")).lower(), str(sc.get("piattaforma")))
        istanti[sensore].append({
            "anno": int(anno),
            "natura": "osservazione",
            "sorgente": f"satellite/{sensore}_{anno}.pmtiles",
            "risoluzione_m": 30 if sensore == "landsat" else 10,
            "sensore": nome,
            "data": dt.strftime("%Y-%m-%d"),
            "ora_utc": dt.strftime("%H:%M"),
            "scena": sc["id"],
            "nuvolosita_pct": sc["nuvolosita_area_pct"],
            "note": (f"Scena del {dt.day} {MESI[dt.month]} {dt.year}, ore {dt.strftime('%H:%M')} UTC. "
                     f"Nuvole e ombre nel riquadro: {str(sc['nuvolosita_area_pct']).replace('.', ',')}%. "
                     + (f"Nessuna scena adeguata per l'anno obiettivo {sc['obiettivo']}: si usa questa. "
                        if sc.get("obiettivo") and int(sc["obiettivo"]) != int(anno) else "")
                     + (f"Scena fuori dalla finestra estiva standard (finestra usata: {sc['stagione']}). "
                        if sc.get("stagione") and sc["stagione"] != f"{STAGIONE[0]}–{STAGIONE[1]}" else "")
                     + "Il livello di marea al momento dello scatto non è uniforme tra le date: "
                     "le differenze di barene e velme possono dipenderne."),
        })
        if (sensore == "landsat" and int(anno) in home_ls) or \
           (sensore == "sentinel-2" and int(anno) == max(int(k.split(':')[1]) for k, v in scelte.items()
                                                       if k.startswith('sentinel-2') and v.get('esito') == 'scelta')):
            w = STAGING / "data" / "home" / f"sat_{sensore}_{anno}.webp"
            immagine_home(tif, w)
            voce = {"anno": int(anno), "sensore": nome, "data": dt.strftime("%Y-%m-%d"),
                    "file": f"home/{w.name}", "risoluzione_m": 30 if sensore == "landsat" else 10}
            for suff in ("_ampia", "_verticale"):
                wv = w.with_name(f"{w.stem}{suff}.webp")
                immagine_home(tif, wv, suff)
                voce[f"file{suff}"] = f"home/{wv.name}"
            home.append(voce)
    (STAGING / "data" / "home").mkdir(parents=True, exist_ok=True)
    (STAGING / "data" / "home" / "sequenza_satellite.json").write_text(json.dumps(sorted(home, key=lambda x: x["anno"]), indent=1))
    log("satellite_tile", "ok", landsat=[i["anno"] for i in istanti["landsat"]],
        sentinel=[i["anno"] for i in istanti["sentinel-2"]], home=len(home))
    return {"istanti": istanti, "home": home, "scelte": scelte}


MESI = ["", "gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto",
        "settembre", "ottobre", "novembre", "dicembre"]


def layers_manifest(istanti: dict) -> list[dict]:
    out = []
    if istanti.get("landsat"):
        out.append({
            "id": "landsat",
            "titolo": "Dal satellite: Landsat",
            "descrizione": (
                "Immagini reali dei satelliti Landsat (NASA/USGS) a colori naturali, 30 m per pixel: una scena estiva "
                "per anno, la più libera da nuvole sul Comune. Stessa resa cromatica per tutti gli anni. "
                "Le scene più vecchie sono di Landsat 5, le più recenti di Landsat 8 e 9: sensori diversi, stessa risoluzione; "
                "il sensore di ogni anno è indicato nel cartiglio."
            ),
            "gruppo": "immagini",
            "tipo": "raster",
            "fonti": ["landsat"],
            "istanti": istanti["landsat"],
            "legenda": {"tipo": "immagine", "titolo": "Colori naturali"},
            "confronto_pixel": True,
            "bounds": list(BBOX),
            "minzoom": 8,
            "maxzoom": 13,
            "attribuzione": "Landsat, cortesia di U.S. Geological Survey (pubblico dominio), via Microsoft Planetary Computer",
        })
    if istanti.get("sentinel-2"):
        out.append({
            "id": "sentinel-2",
            "titolo": "Dal satellite: Sentinel-2",
            "descrizione": (
                "Immagini dei satelliti europei Sentinel-2 (programma Copernicus) a colori naturali, 10 m per pixel: "
                "tre volte più dettagliate di Landsat, disponibili dal 2015. Una scena estiva per anno."
            ),
            "gruppo": "immagini",
            "tipo": "raster",
            "fonti": ["sentinel-2"],
            "istanti": istanti["sentinel-2"],
            "legenda": {"tipo": "immagine", "titolo": "Colori naturali"},
            "confronto_pixel": True,
            "bounds": list(BBOX),
            "minzoom": 8,
            "maxzoom": 14,
            "attribuzione": "Contiene dati Copernicus Sentinel modificati, via Earth Search (Element 84)",
        })
    return out


__all__ = ["main", "layers_manifest", "PROCESSED"]
