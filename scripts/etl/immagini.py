"""Immagini d'archivio da Wikimedia Commons, con licenza verificata.

Per ogni file elencato in data/manifests/immagini-commons.tsv (id <TAB> titolo File:) legge dalla
API di Commons autore, licenza, data e pagina di origine, rifiuta tutto ciò che non è di pubblico
dominio o con licenza Creative Commons libera (CC0, CC BY, CC BY-SA), scarica una miniatura a
1600 px e la converte in WebP. Scrive public/images/archivio/<id>.webp e indice.json.

Aggiornamento atomico: si scrive in una cartella temporanea e la si sostituisce solo se tutti i
file sono validi. Nessuna immagine viene ritoccata oltre il ridimensionamento.
"""

from __future__ import annotations

import html
import io
import json
import re
import shutil
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

UA = "VeneziaCheCambia/1.0 (atlante civico; https://github.com/Sarco95/venezia-che-cambia)"
API = "https://commons.wikimedia.org/w/api.php"
LICENZE_AMMESSE = re.compile(r"^(public domain|pd|cc0|cc by(-sa)? [1-4]\.\d)", re.I)
RADICE = Path(__file__).resolve().parents[2]
DEST = RADICE / "public" / "images" / "archivio"


def _get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def _testo(v: str | None) -> str:
    """Toglie l'HTML dai campi extmetadata (autore, descrizione)."""
    if not v:
        return ""
    return html.unescape(re.sub(r"<[^>]+>", "", v)).strip()


def info(titolo: str) -> dict:
    q = urllib.parse.urlencode(
        {
            "action": "query",
            "titles": titolo,
            "prop": "imageinfo",
            "iiprop": "url|extmetadata|size|mime",
            "iiurlwidth": 1600,
            "format": "json",
        }
    )
    d = json.loads(_get(f"{API}?{q}"))
    pagina = next(iter(d["query"]["pages"].values()))
    if "imageinfo" not in pagina:
        raise ValueError(f"{titolo}: file inesistente su Commons")
    ii = pagina["imageinfo"][0]
    md = ii.get("extmetadata", {})
    val = lambda k: (md.get(k) or {}).get("value")  # noqa: E731
    licenza = _testo(val("LicenseShortName"))
    if not LICENZE_AMMESSE.match(licenza):
        raise ValueError(f"{titolo}: licenza non ammessa ({licenza!r})")
    return {
        "titolo": titolo,
        "pagina": ii["descriptionurl"],
        "miniatura": ii.get("thumburl") or ii["url"],
        "autore": _testo(val("Artist")) or "autore non indicato",
        "licenza": licenza,
        "url_licenza": val("LicenseUrl"),
        "data": _testo(val("DateTimeOriginal")) or None,
        "descrizione": _testo(val("ImageDescription"))[:400] or None,
        "attribuzione_richiesta": (val("AttributionRequired") or "").lower() == "true",
    }


def main(elenco: Path) -> int:
    voci = [
        r.split("\t")
        for r in elenco.read_text().splitlines()
        if r.strip() and not r.startswith("#")
    ]
    tmp = DEST.with_name("archivio.tmp")
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir(parents=True)
    indice, errori = {}, []
    for id_, titolo in voci:
        try:
            meta = info(titolo.strip())
            img = Image.open(io.BytesIO(_get(meta["miniatura"])))
            img = img.convert("RGB")
            img.thumbnail((1600, 1600))
            img.save(tmp / f"{id_}.webp", "WEBP", quality=82, method=6)
            meta.update(file=f"/images/archivio/{id_}.webp", larghezza=img.width, altezza=img.height)
            del meta["miniatura"]
            indice[id_] = meta
            print(f"ok {id_}: {meta['licenza']} — {meta['autore']}")
        except Exception as e:  # una sola immagine non valida blocca l'aggiornamento
            errori.append(f"{id_}: {e}")
        time.sleep(1.0)
    if errori:
        print("\n".join(errori), file=sys.stderr)
        shutil.rmtree(tmp)
        return 1
    (tmp / "indice.json").write_text(json.dumps(indice, ensure_ascii=False, indent=1))
    if DEST.exists():
        shutil.rmtree(DEST)
    tmp.rename(DEST)
    return 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1] if len(sys.argv) > 1 else "data/manifests/immagini-commons.tsv")))
