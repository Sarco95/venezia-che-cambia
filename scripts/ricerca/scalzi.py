"""Ponte degli Scalzi: originali delle due fotografie storiche e miniature delle fotografie
recenti della categoria, per scegliere quella più vicina al punto di vista storico."""
import json
import sys
import time
from pathlib import Path

import requests

API = "https://commons.wikimedia.org/w/api.php"
S = requests.Session()
S.headers["User-Agent"] = "VeneziaCheCambia/0.3 (progetto civico; github.com/Sarco95/venezia-che-cambia)"
out = Path(sys.argv[1])
r = S.get(API, params={"action": "query", "list": "categorymembers", "cmtitle": "Category:Ponte degli Scalzi (Venice)",
                       "cmtype": "file", "cmlimit": 500, "format": "json"}, timeout=60).json()
titoli = [m["title"] for m in r["query"]["categorymembers"]] + ["File:Scalzi Neville 1858.jpg", "File:Scalzi 1934.jpg"]
meta = {}
for i in range(0, len(titoli), 40):
    j = S.get(API, params={"action": "query", "titles": "|".join(titoli[i:i + 40]), "prop": "imageinfo",
                           "iiprop": "url|size|extmetadata", "iiurlwidth": 480, "format": "json", "formatversion": 2},
              timeout=60).json()
    for p in j["query"]["pages"]:
        ii = (p.get("imageinfo") or [{}])[0]
        em = ii.get("extmetadata", {})
        meta[p["title"]] = {"thumb": ii.get("thumburl"), "url": ii.get("url"), "pagina": ii.get("descriptionurl"),
                            "w": ii.get("width"), "h": ii.get("height"),
                            "licenza": em.get("LicenseShortName", {}).get("value"),
                            "url_licenza": em.get("LicenseUrl", {}).get("value"),
                            "autore": (em.get("Artist", {}).get("value") or "")[:300],
                            "data": (em.get("DateTimeOriginal", {}).get("value") or "")[:60],
                            "descr": (em.get("ImageDescription", {}).get("value") or "")[:300]}
for k, (t, v) in enumerate(meta.items()):
    if not v["thumb"]:
        continue
    for _ in range(4):
        b = S.get(v["thumb"], timeout=60)
        if b.ok and b.content[:2] == b"\xff\xd8":
            (out / f"s{k:03d}.jpg").write_bytes(b.content)
            v["miniatura"] = f"s{k:03d}.jpg"
            break
        time.sleep(10)
    time.sleep(1.5)
for t in ["File:Scalzi Neville 1858.jpg", "File:Scalzi 1934.jpg"]:
    b = S.get(meta[t]["url"], timeout=120)
    (out / t[5:].replace(" ", "_")).write_bytes(b.content)
(out / "scalzi.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
print(len(meta))
