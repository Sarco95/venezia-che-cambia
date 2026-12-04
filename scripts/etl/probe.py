#!/usr/bin/env python3
"""Sonda delle fonti.

Legge un elenco di URL (uno per riga, '#' per i commenti, formato `id<TAB>url`)
e, per ciascuno, registra stato HTTP, tipo di contenuto, dimensione dichiarata
e primi byte. Le risposte testuali piccole (HTML, XML, JSON, CSV) vengono salvate
per l'analisi; dalle pagine HTML vengono estratti tutti i collegamenti.

Non scarica file binari di grandi dimensioni: per quelli usa solo HEAD o una
richiesta Range sui primi byte. Solo libreria standard.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

UA = "venezia-che-cambia-probe/0.1 (progetto civico indipendente; atlante open data)"
TEXT_TYPES = ("text/", "application/xml", "application/json", "application/vnd.ogc", "application/geo+json")
MAX_TEXT_BYTES = 4 * 1024 * 1024
SAFE_ID = re.compile(r"^[a-z0-9][a-z0-9._-]{0,80}$")


class LinkParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[dict[str, str]] = []
        self._href: str | None = None
        self._text: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "a":
            self._href = dict(attrs).get("href")
            self._text = []

    def handle_data(self, data: str) -> None:
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag == "a" and self._href:
            self.links.append({"href": self._href, "text": " ".join("".join(self._text).split())[:200]})
            self._href = None


def request(url: str, method: str = "GET", range_bytes: int | None = None, timeout: int = 25):
    headers = {"User-Agent": UA, "Accept": "*/*"}
    if range_bytes:
        headers["Range"] = f"bytes=0-{range_bytes - 1}"
    req = urllib.request.Request(url, method=method, headers=headers)
    return urllib.request.urlopen(req, timeout=timeout)  # noqa: S310 (URL da elenco versionato)


def read_with_deadline(r, limit: int, deadline: float) -> bytes:
    """Legge al massimo `limit` byte, interrompendo se si supera la scadenza complessiva."""
    buf = bytearray()
    while len(buf) < limit:
        if time.monotonic() > deadline:
            raise TimeoutError(f"lettura interrotta dopo 60 s ({len(buf)} byte ricevuti)")
        chunk = r.read(min(65536, limit - len(buf)))
        if not chunk:
            break
        buf.extend(chunk)
    return bytes(buf)


def probe(item_id: str, url: str, outdir: Path) -> dict:
    rec: dict = {"id": item_id, "url": url, "checked_at": datetime.now(timezone.utc).isoformat()}
    try:
        with request(url, range_bytes=None if url.endswith(("/", ".html", ".php")) or "?" in url else 4096) as r:
            rec["status"] = r.status
            rec["final_url"] = r.geturl()
            ctype = r.headers.get("Content-Type", "")
            rec["content_type"] = ctype
            rec["content_length"] = r.headers.get("Content-Length")
            rec["content_range"] = r.headers.get("Content-Range")
            rec["accept_ranges"] = r.headers.get("Accept-Ranges")
            rec["last_modified"] = r.headers.get("Last-Modified")
            body = read_with_deadline(r, MAX_TEXT_BYTES + 1, deadline=time.monotonic() + 60)
            rec["bytes_read"] = len(body)
            rec["head_hex"] = body[:16].hex()
            is_text = any(ctype.startswith(t) for t in TEXT_TYPES) or body[:5] in (b"<?xml", b"<!DOC", b"<html", b"<HTML")
            if is_text and len(body) <= MAX_TEXT_BYTES:
                ext = ".xml" if "xml" in ctype or body[:5] == b"<?xml" else ".json" if "json" in ctype else ".html" if "html" in ctype else ".txt"
                fname = f"{item_id}{ext}"
                (outdir / "bodies" / fname).write_bytes(body)
                rec["saved"] = f"bodies/{fname}"
                rec["sha256"] = hashlib.sha256(body).hexdigest()
                if "html" in ctype or body[:5].lower() in (b"<!doc", b"<html"):
                    p = LinkParser()
                    p.feed(body.decode("utf-8", "replace"))
                    base = rec["final_url"]
                    links = [{"url": urllib.parse.urljoin(base, l["href"]), "text": l["text"]} for l in p.links]
                    (outdir / "links" / f"{item_id}.json").write_text(json.dumps(links, ensure_ascii=False, indent=1))
                    rec["links"] = len(links)
    except urllib.error.HTTPError as e:
        rec["status"] = e.code
        rec["error"] = str(e.reason)[:300]
    except Exception as e:  # rete, TLS, timeout: si registra e si prosegue
        rec["status"] = None
        rec["error"] = f"{type(e).__name__}: {str(e)[:300]}"
    return rec


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("list", type=Path)
    ap.add_argument("--out", type=Path, default=Path("research/probe"))
    args = ap.parse_args()
    (args.out / "bodies").mkdir(parents=True, exist_ok=True)
    (args.out / "links").mkdir(parents=True, exist_ok=True)
    results = []
    for line in args.list.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        item_id, url = line.split("\t", 1) if "\t" in line else line.split(None, 1)
        if not SAFE_ID.match(item_id) or not url.startswith("https://") and not url.startswith("http://"):
            print(f"riga ignorata: {line}", file=sys.stderr)
            continue
        rec = probe(item_id, url.strip(), args.out)
        print(f"{rec.get('status')}\t{item_id}\t{rec.get('content_type', rec.get('error', ''))}")
        results.append(rec)
        time.sleep(1.0)  # cortesia verso i server pubblici
    (args.out / "results.json").write_text(json.dumps(results, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
