"""Scarica le carte topografiche 1941–1943 di pubblico dominio (NARA, US Army Map Service) che
coprono il Comune, per la georeferenziazione. Salva originali e metadati della pagina Commons."""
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
    p |= {"format": "json", "formatversion": 2}
    for _ in range(6):
        r = S.get(API, params=p, timeout=60)
        if r.ok and "error" not in r.json():
            return r.json()
        time.sleep(5)
    return {}


titoli = set()
for s in ['"Defense Overlay" NARA 1003853', "txu-pclmaps-oclc-6540719", "Army Map Service italy 50k Venezia",
          "Army Map Service italy 50k Mestre", "Army Map Service italy 50k Chioggia",
          "Army Map Service italy 50k Burano", "Army Map Service italy 50k Dolo",
          "Army Map Service italy 25k Venezia", "Army Map Service italy 25k Mestre"]:
    r = q(action="query", list="search", srsearch=s, srnamespace=6, srlimit=200)
    titoli |= {x["title"] for x in r.get("query", {}).get("search", [])}
    time.sleep(1)
NOMI = ("Venezia", "Mestre", "Malamocco", "Alberoni", "Pellestrina", "Burano", "Lido", "Mira",
        "Dolo", "Mogliano", "Marcon", "Jesolo", "Cavallino", "Torcello", "Treporti", "Chioggia")
scelte = sorted(t for t in titoli if any(n in t for n in NOMI) and ("Defense Overlay" in t or "Army Map Service" in t)
                and "500k" not in t and "250k" not in t and "world" not in t)
meta = {}
for i in range(0, len(scelte), 40):
    r = q(action="query", titles="|".join(scelte[i:i + 40]), prop="imageinfo", iiprop="url|size|extmetadata")
    for p in r.get("query", {}).get("pages", []):
        ii = (p.get("imageinfo") or [{}])[0]
        em = ii.get("extmetadata", {})
        meta[p["title"]] = {"url": ii.get("url"), "pagina": ii.get("descriptionurl"), "w": ii.get("width"),
                            "h": ii.get("height"), "licenza": em.get("LicenseShortName", {}).get("value"),
                            "descr": (em.get("ImageDescription", {}).get("value") or "")[:600],
                            "autore": (em.get("Artist", {}).get("value") or "")[:300],
                            "data": em.get("DateTimeOriginal", {}).get("value")}
(out / "carte.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
for t, m in meta.items():
    if not m["url"] or m["licenza"] not in ("Public domain", "PD", "CC0"):
        continue
    nome = t[5:].replace(" ", "_")[:120]
    r = S.get(m["url"], timeout=300)
    if r.ok:
        (out / nome).write_bytes(r.content)
        print(nome, len(r.content))
    time.sleep(2)
