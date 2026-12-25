"""Georeferenziazione delle carte topografiche storiche (US Army Map Service 1:50.000, 1943–44).

Le carte italiane di quel periodo hanno per cornice un trapezio di meridiani e paralleli con
coordinate stampate agli angoli (latitudine; longitudine contata dal meridiano di Roma, Monte
Mario, che la carta stessa dichiara a 12°27'07,1" est di Greenwich). Il metodo:

1. trova la cornice nella scansione (le quattro linee del bordo, misurate su più punti);
2. per ogni punto della griglia di uscita (gradi WGS84) calcola le coordinate (u, v) dentro il
   trapezio, lineari in longitudine e latitudine, e preleva il pixel corrispondente con
   interpolazione bilineare dei quattro angoli: nessun dettaglio aggiunto;
3. misura lo spostamento residuo del vecchio datum rispetto al WGS84 confrontando le acque della
   carta con l'occorrenza d'acqua JRC (correlazione di fase sulle aree stabili) e lo applica;
4. scrive un GeoTIFF RGBA (fuori cornice trasparente) e l'archivio PMTiles.

L'errore residuo è stimato e dichiarato nei metadati: la carta non va usata per misure di
dettaglio.
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
import rasterio
from PIL import Image
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject

Image.MAX_IMAGE_PIXELS = None
RADICE = Path(__file__).resolve().parents[2]
PASSO = 0.00004  # gradi, circa 3–4,5 m: la scansione a 1:50.000 vale ~3,7 m per pixel


def dms(g: float, m: float = 0, s: float = 0) -> float:
    return g + m / 60 + s / 3600


def linea(img: np.ndarray, verticale: bool, estremi: tuple[float, float], campioni: list[int],
          inizio: float, fine: float, finestra: int = 8):
    """Linea di cornice: nei campioni cerca il pixel più scuro entro ±finestra dalla posizione
    stimata (interpolata tra i due estremi indicati a mano), poi retta ai minimi quadrati
    scartando i campioni anomali finché lo scarto massimo resta sotto 2 pixel."""
    pts = []
    for c in campioni:
        stima = int(round(estremi[0] + (estremi[1] - estremi[0]) * (c - inizio) / (fine - inizio)))
        if verticale:
            seg = img[c - 20:c + 20, stima - finestra:stima + finestra + 1].mean(axis=0)
            pts.append((stima - finestra + int(seg.argmin()), c))
        else:
            seg = img[stima - finestra:stima + finestra + 1, c - 20:c + 20].mean(axis=1)
            pts.append((c, stima - finestra + int(seg.argmin())))
    p = np.array(pts, dtype=float)
    t, q = (p[:, 1], p[:, 0]) if verticale else (p[:, 0], p[:, 1])
    tieni = np.ones(len(t), bool)
    for _ in range(len(t) - 3):
        a, b = np.polyfit(t[tieni], q[tieni], 1)
        r = np.abs(q - (a * t + b))
        if r[tieni].max() < 2:
            break
        tieni[np.argmax(np.where(tieni, r, -1))] = False
    return ("v" if verticale else "h", a, b, float(r[tieni].max()))


def incrocio(v, h):
    """Intersezione tra x = a1*y + b1 e y = a2*x + b2."""
    _, a1, b1, _ = v
    _, a2, b2, _ = h
    y = (a2 * b1 + b2) / (1 - a1 * a2)
    return a1 * y + b1, y


def angoli(img: np.ndarray, stima: dict) -> tuple[dict, float]:
    """stima: per ogni lato le due posizioni approssimative agli estremi (lette sulla scansione)."""
    y0, y1 = (stima["alto"][0] + stima["alto"][1]) / 2, (stima["basso"][0] + stima["basso"][1]) / 2
    x0, x1 = (stima["sinistra"][0] + stima["sinistra"][1]) / 2, (stima["destra"][0] + stima["destra"][1]) / 2
    ys = list(np.linspace(y0 + 150, y1 - 150, 25).astype(int))
    xs = list(np.linspace(x0 + 150, x1 - 150, 25).astype(int))
    sx = linea(img, True, stima["sinistra"], ys, y0, y1)
    dx = linea(img, True, stima["destra"], ys, y0, y1)
    al = linea(img, False, stima["alto"], xs, x0, x1)
    ba = linea(img, False, stima["basso"], xs, x0, x1)
    scarto = max(sx[3], dx[3], al[3], ba[3])
    return {"no": incrocio(sx, al), "ne": incrocio(dx, al), "so": incrocio(sx, ba), "se": incrocio(dx, ba)}, scarto


def raddrizza(img_rgb: np.ndarray, ang: dict, o: float, e: float, s: float, n: float, spost=(0.0, 0.0)):
    """Griglia di uscita in gradi; (u, v) lineari in lon/lat; pixel per interpolazione bilineare."""
    dlon, dlat = spost
    lons = np.arange(o + dlon, e + dlon, PASSO)
    lats = np.arange(n + dlat, s + dlat, -PASSO)
    lo, la = np.meshgrid(lons, lats)
    u = (lo - dlon - o) / (e - o)
    v = (n - (la - dlat)) / (n - s)
    P = {k: np.array(val) for k, val in ang.items()}
    top = P["no"][:, None, None] * (1 - u) + P["ne"][:, None, None] * u
    bot = P["so"][:, None, None] * (1 - u) + P["se"][:, None, None] * u
    xy = top * (1 - v) + bot * v
    mx, my = xy[0].astype(np.float32), xy[1].astype(np.float32)
    out = cv2.remap(img_rgb, mx, my, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    alfa = ((u >= 0) & (u <= 1) & (v >= 0) & (v <= 1)).astype(np.uint8) * 255
    return out, alfa, from_origin(lons[0] - PASSO / 2, lats[0] + PASSO / 2, PASSO, PASSO)


def maschera_acqua_carta(rgb: np.ndarray) -> np.ndarray:
    """Le acque della carta sono stampate in azzurro pallido: il blu supera il rosso, la terra
    (carta color crema) no. Si escludono i tratti scuri (testi, linee)."""
    r, b = rgb[..., 0].astype(np.int16), rgb[..., 2].astype(np.int16)
    return ((b - r > 5) & (b > 150)).astype(np.float32)


def spostamento(rgb, alfa, transform, occ_tif: Path) -> tuple[float, float, float]:
    """Correlazione di fase tra acqua della carta e acqua JRC (occorrenza ≥ 70%) sulla stessa griglia."""
    acqua = maschera_acqua_carta(rgb)
    acqua = cv2.GaussianBlur(acqua, (0, 0), 3)
    with rasterio.open(occ_tif) as s:
        rif = np.zeros(acqua.shape, dtype=np.float32)
        reproject(s.read(1).astype(np.float32), rif, src_transform=s.transform, src_crs=s.crs,
                  dst_transform=transform, dst_crs="EPSG:4326", resampling=Resampling.bilinear)
    rif = ((rif >= 70) & (rif <= 100)).astype(np.float32)
    rif = cv2.GaussianBlur(rif, (0, 0), 3)
    m = (alfa > 0).astype(np.float32)
    fin = cv2.createHanningWindow(acqua.shape[::-1], cv2.CV_32F) * m
    (dx, dy), risposta = cv2.phaseCorrelate((acqua * fin).astype(np.float32), (rif * fin).astype(np.float32))
    # dx, dy in pixel della griglia: la carta va spostata di (dx, dy) per sovrapporsi al riferimento
    return dx * PASSO, -dy * PASSO, risposta


def elabora(conf: dict, cartella_carte: Path, occ_tif: Path, dest: Path) -> dict:
    src = cartella_carte / conf["file"]
    rgb = np.asarray(Image.open(src).convert("RGB"))
    grigio = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(float)
    ang, scarto = angoli(grigio, conf["cornice_px"])
    roma = dms(*conf["meridiano_roma_dms"])
    o = roma - dms(*conf["ovest_dms"])
    e = roma - dms(*conf["est_dms"])
    n, s = dms(*conf["nord_dms"]), dms(*conf["sud_dms"])
    out, alfa, tr = raddrizza(rgb, ang, o, e, s, n)
    if isinstance(conf.get("spostamento_gradi"), list):
        # stesso datum dei fogli vicini: si riusa lo spostamento misurato dove c'è più acqua
        dlon, dlat = conf["spostamento_gradi"]
        risposta = float("nan")
    else:
        dlon, dlat, risposta = spostamento(out, alfa, tr, occ_tif)
    out, alfa, tr = raddrizza(rgb, ang, o, e, s, n, (dlon, dlat))
    dest.mkdir(parents=True, exist_ok=True)
    tif = dest / f"{conf['id']}.tif"
    prof = {"driver": "GTiff", "height": out.shape[0], "width": out.shape[1], "count": 4, "dtype": "uint8",
            "crs": "EPSG:4326", "transform": tr, "photometric": "RGB", "alpha": "YES", "compress": "deflate"}
    with rasterio.open(tif, "w", **prof) as d:
        d.write(np.dstack([out, alfa]).transpose(2, 0, 1))
    pm = dest / f"{conf['id']}.pmtiles"
    pm.unlink(missing_ok=True)
    subprocess.run(["rio", "pmtiles", str(tif), str(pm), "--format", "WEBP", "--rgba", "--resampling", "bilinear",
                    "--tile-size", "512", "--zoom-levels", "9..15", "--silent", "-j", "2"], check=True)
    m_per_grado_lon = 111320 * np.cos(np.radians((n + s) / 2))
    return {
        "id": conf["id"],
        "angoli_px": {k: [round(float(v[0]), 1), round(float(v[1]), 1)] for k, v in ang.items()},
        "scarto_cornice_px": round(scarto, 1),
        "spostamento_datum_m": [round(dlon * m_per_grado_lon, 1), round(dlat * 110950, 1)],
        "risposta_correlazione": round(float(risposta), 3),
        "spostamento_gradi": [dlon, dlat],
        "bounds": [round(o + dlon, 6), round(s + dlat, 6), round(e + dlon, 6), round(n + dlat, 6)],
        "tif": str(tif),
    }


if __name__ == "__main__":
    confs = json.loads((RADICE / "data/manifests/carte-storiche.json").read_text())["carte"]
    cartella, occ, dest = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    risultati: dict = {}
    for c in confs:
        if c.get("spostamento_gradi") == "come 51-II":
            c["spostamento_gradi"] = risultati["ams-1944-51-ii"]["spostamento_gradi"]
        if (cartella / c["file"]).exists():
            risultati[c["id"]] = elabora(c, cartella, occ, dest)
            print(json.dumps(risultati[c["id"]], indent=1))
    (dest / "georeferenziazione.json").write_text(json.dumps(risultati, indent=1))
