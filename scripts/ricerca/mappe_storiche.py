"""Cerca su Wikimedia Commons carte storiche e fotografie per il prototipo del territorio."""
import json
import sys
import time
from pathlib import Path

import requests

API = "https://commons.wikimedia.org/w/api.php"
S = requests.Session()
S.headers["User-Agent"] = "VeneziaCheCambia/0.3 (progetto civico; github.com/Sarco95/venezia-che-cambia)"
out = Path(sys.argv[1])


def q(**p):
    p |= {"format": "json", "formatversion": 2, "maxlag": 5}
    for _ in range(5):
        r = S.get(API, params=p, timeout=60)
        if r.ok and "error" not in r.json():
            return r.json()
        time.sleep(5)
    return {}


def cerca(testo, n=100):
    r = q(action="query", list="search", srsearch=testo, srnamespace=6, srlimit=n)
    return [x["title"] for x in r.get("query", {}).get("search", [])]


def membri(cat, tipo="file", n=500):
    r = q(action="query", list="categorymembers", cmtitle=cat, cmtype=tipo, cmlimit=n)
    return [x["title"] for x in r.get("query", {}).get("categorymembers", [])]


def info(titoli):
    res = {}
    for i in range(0, len(titoli), 40):
        r = q(action="query", titles="|".join(titoli[i : i + 40]), prop="imageinfo|coordinates",
              iiprop="url|size|extmetadata|mime", iiurlwidth=800)
        for p in r.get("query", {}).get("pages", []):
            ii = (p.get("imageinfo") or [{}])[0]
            em = ii.get("extmetadata", {})
            res[p["title"]] = {
                "w": ii.get("width"), "h": ii.get("height"), "url": ii.get("url"),
                "thumb": ii.get("thumburl"), "mime": ii.get("mime"),
                "licenza": em.get("LicenseShortName", {}).get("value"),
                "data": em.get("DateTimeOriginal", {}).get("value"),
                "descr": (em.get("ImageDescription", {}).get("value") or "")[:400],
                "coord": p.get("coordinates"),
            }
    return res


ris = {}
for t in ['"Defense Overlay" Venice', '"Defense Overlay" Mestre', '"Defense Overlay" Marghera',
          '"Defense Overlay" Lido', '"Defense Overlay" Murano', '"Defense Overlay" Burano',
          '"Defense Overlay" Malamocco', '"Defense Overlay" Pellestrina', '"Defense Overlay" Tessera',
          '"Defense Overlay" Mira', '"Defense Overlay" Chioggia', 'intitle:"Defense Overlay" Italy',
          'Army Map Service Venezia', 'AMS M891 Venezia', 'carta topografica Venezia 1940',
          'Kriegskarte Venedig', 'Zach Kriegskarte Venezia', 'IGM Venezia 1891 carta',
          'Ponte degli Scalzi ferro 1858', 'iron bridge Scalzi Venice photograph',
          'Isola delle Tresse', 'Ponte della Libertà costruzione 1933']:
    ris[t] = cerca(t)
    time.sleep(1)
cats = {}
for c in ["Category:Ponte degli Scalzi", "Category:History of Ponte degli Scalzi",
          "Category:Old maps of Venice", "Category:Old maps of the Venetian Lagoon",
          "Category:Maps of Mestre", "Category:Old maps of Mestre",
          "Category:Defense Overlay maps of Italy", "Category:Army Map Service maps of Italy",
          "Category:Kriegskarte von Zach"]:
    cats[c] = {"file": membri(c), "sub": membri(c, "subcat")}
    time.sleep(1)
tutti = sorted({t for v in ris.values() for t in v} | {t for v in cats.values() for t in v["file"]})
(out / "ricerche.json").write_text(json.dumps({"ricerche": ris, "categorie": cats}, ensure_ascii=False, indent=1))
(out / "info.json").write_text(json.dumps(info(tutti[:600]), ensure_ascii=False, indent=1))
print(len(tutti))
