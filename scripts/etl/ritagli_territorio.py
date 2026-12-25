"""Ritagli allineati al pixel per l'apertura del sito: la stessa porzione di territorio dalla carta
del 1944 e dall'immagine Sentinel-2 più recente, sulla stessa griglia Web Mercator.

Le immagini satellitari si leggono dalle tessere PMTiles già pubblicate (nessun nuovo download);
la carta dal GeoTIFF prodotto da georef_carta.py. Uscita: WebP a qualità alta.

Uso: python scripts/etl/ritagli_territorio.py <carta.tif> <sentinel.pmtiles> <uscita> <nome> o s e n larghezza
"""
from __future__ import annotations

import io
import math
import sys
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from pmtiles.reader import MmapSource, Reader
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject, transform_bounds

R = 6378137.0


def merc(lon: float, lat: float) -> tuple[float, float]:
    return R * math.radians(lon), R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def mosaico(pm: Path, o: float, s: float, e: float, n: float, z: int) -> tuple[np.ndarray, tuple]:
    with open(pm, "rb") as f:
        rd = Reader(MmapSource(f))
        nt = 2 ** z
        x0 = int((o + 180) / 360 * nt)
        x1 = int((e + 180) / 360 * nt)
        ty = lambda lat: int((1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * nt)
        y0, y1 = ty(n), ty(s)
        ts = 512
        img = np.zeros(((y1 - y0 + 1) * ts, (x1 - x0 + 1) * ts, 3), np.uint8)
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                d = rd.get(z, x, y)
                if d:
                    t = np.asarray(Image.open(io.BytesIO(d)).convert("RGB").resize((ts, ts)))
                    img[(y - y0) * ts:(y - y0 + 1) * ts, (x - x0) * ts:(x - x0 + 1) * ts] = t
    mondo = 2 * math.pi * R
    passo = mondo / (nt * ts)
    ox = -mondo / 2 + x0 * ts * passo
    oy = mondo / 2 - y0 * ts * passo
    return img, (ox, oy, passo)


def main(carta: Path, pm: Path, dest: Path, nome: str, o: float, s: float, e: float, n: float, larg: int) -> None:
    (xa, ya), (xb, yb) = merc(o, s), merc(e, n)
    alt = round(larg * (yb - ya) / (xb - xa))
    tr = from_bounds(xa, ya, xb, yb, larg, alt)
    # satellite: livello di zoom più vicino alla risoluzione richiesta, poi ricampionamento
    z = max(10, min(14, round(math.log2(2 * math.pi * R / 512 / ((xb - xa) / larg)))))
    img, (ox, oy, passo) = mosaico(pm, o, s, e, n, z)
    sat = np.zeros((3, alt, larg), np.uint8)
    for b in range(3):
        reproject(img[..., b], sat[b], src_transform=rasterio.Affine(passo, 0, ox, 0, -passo, oy), src_crs="EPSG:3857",
                  dst_transform=tr, dst_crs="EPSG:3857", resampling=Resampling.lanczos)
    with rasterio.open(carta) as c:
        car = np.zeros((4, alt, larg), np.uint8)
        for b in range(4):
            reproject(c.read(b + 1), car[b], src_transform=c.transform, src_crs=c.crs, dst_transform=tr,
                      dst_crs="EPSG:3857", resampling=Resampling.lanczos)
    dest.mkdir(parents=True, exist_ok=True)
    Image.fromarray(sat.transpose(1, 2, 0)).save(dest / f"{nome}-satellite.webp", quality=82, method=6)
    Image.fromarray(car[:3].transpose(1, 2, 0)).save(dest / f"{nome}-carta.webp", quality=80, method=6)
    print(nome, larg, alt, "zoom satellite", z)


if __name__ == "__main__":
    a = sys.argv
    main(Path(a[1]), Path(a[2]), Path(a[3]), a[4], *map(float, a[5:9]), int(a[9]))
