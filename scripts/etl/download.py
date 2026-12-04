"""Downloader riproducibile.

- streaming su file temporaneo, rinomina atomica solo a download completo e verificato;
- ripresa con HTTP Range quando il server lo consente;
- retry con backoff limitato, timeout espliciti;
- verifica della "firma" del file (ZIP, GeoTIFF, XLSX, CSV, JSON, XML) per scartare
  pagine HTML di errore servite al posto del file;
- checksum SHA-256 e registro in data/manifests/downloads.json.
"""

from __future__ import annotations

import hashlib
import json
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from config import MANIFESTS, RAW, safe_name

UA = "venezia-che-cambia-etl/0.1 (progetto civico indipendente; atlante open data)"
CHUNK = 1 << 20


class DownloadError(RuntimeError):
    pass


SIGNATURES: dict[str, tuple[bytes, ...]] = {
    "zip": (b"PK\x03\x04",),
    "xlsx": (b"PK\x03\x04",),
    "tif": (b"II*\x00", b"MM\x00*", b"II+\x00", b"MM\x00+"),
    "pdf": (b"%PDF",),
    "pbf": (b"\x00\x00",),  # OSM PBF: lunghezza BlobHeader big-endian (primi due byte nulli)
    "pmtiles": (b"PMTiles",),
}


def check_signature(path: Path, fmt: str) -> None:
    head = path.open("rb").read(512)
    low = head.lstrip().lower()
    looks_html = low.startswith((b"<!doctype html", b"<html")) or b"<html" in low[:200]
    if fmt in SIGNATURES:
        if not head.startswith(SIGNATURES[fmt]):
            raise DownloadError(f"{path.name}: firma non valida per {fmt} (primi byte {head[:8]!r})")
    elif fmt in ("csv", "json", "geojson", "txt"):
        if looks_html:
            raise DownloadError(f"{path.name}: atteso {fmt}, ricevuta una pagina HTML")
        if fmt in ("json", "geojson"):
            json.loads(path.read_text(encoding="utf-8-sig"))
    elif fmt == "xml":
        if looks_html or not low.startswith((b"<?xml", b"<")):
            raise DownloadError(f"{path.name}: XML non valido")
    elif fmt == "html":
        pass
    else:
        raise DownloadError(f"formato sconosciuto: {fmt}")


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(CHUNK), b""):
            h.update(chunk)
    return h.hexdigest()


@dataclass
class Risultato:
    source_id: str
    url: str
    path: Path
    sha256: str
    size: int
    fetched_at: str
    last_modified: str | None
    from_cache: bool


def _open(url: str, start: int, timeout: int):
    headers = {"User-Agent": UA}
    if start:
        headers["Range"] = f"bytes={start}-"
    return urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=timeout)  # noqa: S310


def fetch(source_id: str, url: str, filename: str, fmt: str, *, retries: int = 4, timeout: int = 90,
          max_bytes: int = 8 * 1024**3, refresh: bool = False) -> Risultato:
    """Scarica `url` in data/raw/<source_id>/<filename>."""
    if not url.startswith("https://") and not url.startswith("http://"):
        raise DownloadError(f"URL non ammesso: {url}")
    dest_dir = RAW / safe_name(source_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / safe_name(filename)
    part = dest.with_suffix(dest.suffix + ".part")

    if dest.exists() and not refresh:
        check_signature(dest, fmt)
        # data di acquisizione: quella del file in cache (download originale), non quella del run
        acquisito = datetime.fromtimestamp(dest.stat().st_mtime, timezone.utc).isoformat()
        res = Risultato(source_id, url, dest, sha256(dest), dest.stat().st_size, acquisito, None, True)
        registra(res)
        return res

    last_modified = None
    for attempt in range(1, retries + 1):
        start = part.stat().st_size if part.exists() else 0
        try:
            with _open(url, start, timeout) as r:
                if start and r.status != 206:
                    start = 0  # il server ignora il Range: si riparte da zero
                last_modified = r.headers.get("Last-Modified")
                mode = "ab" if start else "wb"
                written = start
                with part.open(mode) as f:
                    while True:
                        chunk = r.read(CHUNK)
                        if not chunk:
                            break
                        written += len(chunk)
                        if written > max_bytes:
                            raise DownloadError(f"{url}: supera il limite di {max_bytes} byte")
                        f.write(chunk)
                expected = r.headers.get("Content-Length")
                if expected is not None and r.status == 200 and int(expected) != written:
                    raise DownloadError(f"{url}: scaricati {written} byte su {expected}")
            break
        except DownloadError:
            raise
        except urllib.error.HTTPError as e:
            if e.code in (404, 410, 401, 403):
                raise DownloadError(f"{url}: HTTP {e.code}") from e
            err: Exception = e
        except Exception as e:  # rete/timeout
            err = e
        if attempt == retries:
            raise DownloadError(f"{url}: fallito dopo {retries} tentativi ({err})")
        time.sleep(min(60, 5 * 2 ** (attempt - 1)))

    check_signature(part, fmt)
    part.replace(dest)
    res = Risultato(source_id, url, dest, sha256(dest), dest.stat().st_size,
                    datetime.now(timezone.utc).isoformat(), last_modified, False)
    registra(res)
    return res


def registra(res: Risultato) -> None:
    MANIFESTS.mkdir(parents=True, exist_ok=True)
    reg_path = MANIFESTS / "downloads.json"
    reg = json.loads(reg_path.read_text()) if reg_path.exists() else {}
    chiave = f"{res.source_id}/{res.path.name}"
    prec = reg.get(chiave)
    if prec and prec.get("sha256") == res.sha256:
        return  # stesso file già registrato: si conserva la data di acquisizione originale
    reg[chiave] = {
        "url": res.url,
        "sha256": res.sha256,
        "bytes": res.size,
        "acquisito_il": res.fetched_at,
        "last_modified": res.last_modified,
    }
    tmp = reg_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(reg, indent=1, ensure_ascii=False, sort_keys=True))
    tmp.replace(reg_path)
