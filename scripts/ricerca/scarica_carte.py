"""Scarica i fogli 1:50.000 del US Army Map Service (1943–44, pubblico dominio) attorno a
Venezia: trova la categoria Commons del foglio 51-II e ne prende i vicini (51-I, 51-III, 51-IV,
52-III, 52-IV, 38-II/III, 64-I). Salva originali e metadati."""
import json
import re
import sys
import time
from pathlib import Path

import requests

API = "https://commons.wikimedia.org/w/api.php"
S = requests.Session()
S.headers["User-Agent"] = "VeneziaCheCambia/0.3 (progetto civico; github.com/Sarco95/venezia-che-cambia)"
out = Path(sys.argv[1])
NOTO = "File:Map by the US Army Map Service - Venezia - italy 50k - txu-pclmaps-oclc-6540719-venezia-51-ii.jpg"
VOGLIO = re.compile(r"-(51-i|51-iii|51-iv|52-iii|52-iv|38-ii|38-iii|64-i)\.jpg$", re.I)


def q(**p):
    p |= {"format": "json", "formatversion": 2}
    for _ in range(6):
        r = S.get(API, params=p, timeout=60)
        if r.ok and "error" not in r.json():
            return r.json()
        time.sleep(5)
    return {}


cats = [c["title"] for c in q(action="query", titles=NOTO, prop="categories", cllimit=50)["query"]["pages"][0].get("categories", [])]
print(cats)
trovati = set()
for c in cats:
    cont = {}
    while True:
        r = q(action="query", list="categorymembers", cmtitle=c, cmtype="file", cmlimit=500, **cont)
        for m in r.get("query", {}).get("categorymembers", []):
            if VOGLIO.search(m["title"]) and "6540719" in m["title"]:
                trovati.add(m["title"])
        if "continue" not in r:
            break
        cont = {"cmcontinue": r["continue"]["cmcontinue"]}
print(sorted(trovati))
meta = {}
for t in sorted(trovati):
    r = q(action="query", titles=t, prop="imageinfo", iiprop="url|size|extmetadata")
    p = r["query"]["pages"][0]
    ii = (p.get("imageinfo") or [{}])[0]
    em = ii.get("extmetadata", {})
    meta[t] = {"url": ii.get("url"), "pagina": ii.get("descriptionurl"), "w": ii.get("width"), "h": ii.get("height"),
               "licenza": em.get("LicenseShortName", {}).get("value"),
               "descr": (em.get("ImageDescription", {}).get("value") or "")[:400]}
    if meta[t]["licenza"] == "Public domain":
        b = S.get(ii["url"], timeout=300)
        nome = re.search(r"6540719-(.+)$", t).group(1)
        (out / nome).write_bytes(b.content)
        print(nome, len(b.content))
    time.sleep(2)
(out / "carte.json").write_text(json.dumps({"categorie": cats, "fogli": meta}, ensure_ascii=False, indent=1))
