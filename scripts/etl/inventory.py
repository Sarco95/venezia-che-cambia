"""Inventario dei file scaricati: struttura reale di archivi, vettori, raster e tabelle.

Produce data/validation/inventory.md, usato per scrivere e verificare i passi di
elaborazione sulla base del contenuto effettivo dei file (non di ipotesi).
"""

from __future__ import annotations

import json
import zipfile
from pathlib import Path

from config import RAW, VALIDATION

MAX_RIGHE = 12


def _zip(path: Path, out: list[str]) -> None:
    with zipfile.ZipFile(path) as z:
        nomi = z.namelist()
        out.append(f"- archivio: {len(nomi)} file")
        for n in nomi[:40]:
            info = z.getinfo(n)
            out.append(f"  - `{n}` ({info.file_size:,} byte)")
        if len(nomi) > 40:
            out.append(f"  - … altri {len(nomi) - 40}")


def _vector(path: Path, out: list[str], filtro: str | None) -> None:
    import pyogrio

    uri = f"/vsizip/{path}" if path.suffix == ".zip" else str(path)
    try:
        layers = pyogrio.list_layers(uri)
    except Exception as e:  # noqa: BLE001
        out.append(f"- vettoriale non leggibile direttamente: {e}")
        return
    for name, geom in layers[:20]:
        try:
            info = pyogrio.read_info(uri, layer=name)
        except Exception as e:  # noqa: BLE001
            out.append(f"- layer `{name}`: errore {e}")
            continue
        out.append(f"- layer `{name}` ({geom}): {info['features']} elementi, CRS `{info['crs']}`")
        out.append(f"  - campi: {', '.join(info['fields'])}")
        if filtro and info["features"] and info["features"] < 2_000_000:
            import geopandas as gpd

            df = gpd.read_file(uri, layer=name, ignore_geometry=True)
            mask = df.astype(str).apply(lambda c: c.str.contains(filtro, case=False, na=False)).any(axis=1)
            sel = df[mask].head(MAX_RIGHE)
            out.append(f"  - righe che contengono «{filtro}»: {int(mask.sum())}")
            if len(sel):
                out.append("```")
                out.append(sel.to_string(max_colwidth=40))
                out.append("```")


def _raster(path: Path, out: list[str]) -> None:
    import rasterio

    with rasterio.open(path) as r:
        out.append(
            f"- raster {r.width}×{r.height}, {r.count} bande, {r.dtypes[0]}, nodata={r.nodata}, "
            f"CRS `{r.crs}`, risoluzione {r.res}, bounds {tuple(round(b, 1) for b in r.bounds)}"
        )


def _tabella(path: Path, out: list[str], filtro: str | None) -> None:
    import pandas as pd

    engine = "odf" if path.suffix == ".ods" else None
    fogli = pd.read_excel(path, sheet_name=None, header=None, engine=engine)
    for nome, df in fogli.items():
        out.append(f"- foglio `{nome}`: {df.shape[0]} righe × {df.shape[1]} colonne")
        out.append("```")
        out.append(df.head(MAX_RIGHE).to_string(max_colwidth=28))
        out.append("```")
        if filtro:
            mask = df.astype(str).apply(lambda c: c.str.contains(filtro, case=False, na=False)).any(axis=1)
            if mask.any():
                out.append(f"  righe con «{filtro}»:")
                out.append("```")
                out.append(df[mask].head(MAX_RIGHE).to_string(max_colwidth=28))
                out.append("```")


def main() -> int:
    VALIDATION.mkdir(parents=True, exist_ok=True)
    out = ["# Inventario dei file acquisiti", ""]
    for path in sorted(RAW.rglob("*")):
        if not path.is_file() or path.suffix == ".part":
            continue
        rel = path.relative_to(RAW)
        out.append(f"## `{rel}`")
        out.append(f"- dimensione: {path.stat().st_size:,} byte")
        try:
            if path.suffix == ".zip":
                _zip(path, out)
                with zipfile.ZipFile(path) as z:
                    nomi = z.namelist()
                tifs = [n for n in nomi if n.lower().endswith((".tif", ".tiff"))]
                if tifs:
                    _raster(Path(f"/vsizip/{path}/{tifs[0]}"), out)
                elif any(n.lower().endswith((".shp", ".gpkg")) for n in nomi):
                    filtro = "Venezia" if "ccs_" not in path.name else None
                    _vector(path, out, filtro)
            elif path.suffix in (".xlsx", ".ods", ".xls"):
                _tabella(path, out, "Venezia")
            elif path.suffix in (".tif", ".tiff"):
                _raster(path, out)
            elif path.suffix in (".json", ".geojson"):
                out.append(f"- JSON: chiavi {list(json.loads(path.read_text())[:1] if False else [])}")
        except Exception as e:  # noqa: BLE001 — l'inventario non deve interrompersi
            out.append(f"- **errore di lettura**: {type(e).__name__}: {e}")
        out.append("")
    (VALIDATION / "inventory.md").write_text("\n".join(out))
    print(f"inventario: {VALIDATION / 'inventory.md'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
