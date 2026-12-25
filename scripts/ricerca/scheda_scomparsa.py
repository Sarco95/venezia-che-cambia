"""Candidati per la scheda esemplare di Venezia scomparsa: fotografie storiche (prima del 1960) di
Molino Stucky, del ponte in ferro degli Scalzi e dell'ospedale Umberto I, con licenza e data."""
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
        time.sleep(8)
    return {}


def membri(cat, tipo):
    r = q(action="query", list="categorymembers", cmtitle=cat, cmtype=tipo, cmlimit=500)
    return [x["title"] for x in r.get("query", {}).get("categorymembers", [])]


cats = ["Category:Molino Stucky", "Category:Ponte degli Scalzi", "Category:Ospedale Umberto I (Mestre)",
        "Category:Old photographs of Venice", "Category:Molino Stucky in the 19th century",
        "Category:Molino Stucky in the 20th century"]
titoli = set()
for c in cats:
    titoli |= set(membri(c, "file"))
    for sc in membri(c, "subcat"):
        titoli |= set(membri(sc, "file"))
        time.sleep(0.5)
for s in ["Molino Stucky 1900", "Molino Stucky Naya", "Mulino Stucky fotografia", "ponte in ferro Scalzi Naya",
          "Ponte di ferro Canal Grande stazione", "ospedale Umberto I Mestre cartolina"]:
    r = q(action="query", list="search", srsearch=s, srnamespace=6, srlimit=50)
    titoli |= {x["title"] for x in r.get("query", {}).get("search", [])}
titoli = sorted(titoli)
res = {}
for i in range(0, len(titoli), 40):
    r = q(action="query", titles="|".join(titoli[i:i + 40]), prop="imageinfo|coordinates",
          iiprop="url|size|extmetadata", iiurlwidth=640)
    for p in r.get("query", {}).get("pages", []):
        ii = (p.get("imageinfo") or [{}])[0]
        em = ii.get("extmetadata", {})
        res[p["title"]] = {"thumb": ii.get("thumburl"), "url": ii.get("url"), "pagina": ii.get("descriptionurl"),
                           "w": ii.get("width"), "h": ii.get("height"),
                           "licenza": em.get("LicenseShortName", {}).get("value"),
                           "data": (em.get("DateTimeOriginal", {}).get("value") or "")[:80],
                           "autore": (em.get("Artist", {}).get("value") or "")[:200],
                           "descr": (em.get("ImageDescription", {}).get("value") or "")[:300],
                           "coord": p.get("coordinates")}
(out / "candidati.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
# miniature dei candidati con una data anteriore al 1960 o senza data, per la revisione visiva
import re
n = 0
for t, v in res.items():
    anni = [int(a) for a in re.findall(r"\b(1[89]\d\d)\b", (v["data"] or "") + " " + t)]
    if v["thumb"] and (not anni or min(anni) < 1960) and v["licenza"] and re.search(r"public domain|pd|cc0|cc by", v["licenza"], re.I):
        b = S.get(v["thumb"], timeout=60)
        if b.ok and b.content[:2] == b"\xff\xd8":
            (out / f"m{n:03d}.jpg").write_bytes(b.content)
            v["miniatura"] = f"m{n:03d}.jpg"
            n += 1
        time.sleep(1.5)
(out / "candidati.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
print(len(res), n)
