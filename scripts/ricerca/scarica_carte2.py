"""Seconda passata: scarica con attese più lunghe i fogli AMS 1:50.000 rimasti (51-I, 51-IV,
52-IV) e cerca il 51-III."""
import json
import re
import sys
import time
from pathlib import Path

import requests

API = "https://commons.wikimedia.org/w/api.php"
S = requests.Session()
S.headers["User-Agent"] = "VeneziaCheCambia/0.3 (progetto civico; github.com/Sarco95/venezia-che-cambia; contatto via GitHub)"
out = Path(sys.argv[1])
TITOLI = [
    "File:Map by the US Army Map Service - Treviso - italy 50k - txu-pclmaps-oclc-6540719-treviso-51-i.jpg",
    "File:Map by the US Army Map Service - Salzano - italy 50k - txu-pclmaps-oclc-6540719-salzano-51-iv.jpg",
    "File:Map by the US Army Map Service - S. Dona di Piave - italy 50k - txu-pclmaps-oclc-6540719-s-dona-di-piave-52-iv.jpg",
]
r = S.get(API, params={"action": "query", "list": "search", "srsearch": 'intitle:"51-iii" "Army Map Service"',
                        "srnamespace": 6, "format": "json", "srlimit": 50}, timeout=60).json()
extra = [x["title"] for x in r.get("query", {}).get("search", []) if "6540719" in x["title"]]
print("51-III:", extra)
meta = {}
for t in TITOLI + extra:
    ii = S.get(API, params={"action": "query", "titles": t, "prop": "imageinfo", "iiprop": "url|size|extmetadata",
                            "format": "json", "formatversion": 2}, timeout=60).json()["query"]["pages"][0]["imageinfo"][0]
    lic = ii["extmetadata"].get("LicenseShortName", {}).get("value")
    meta[t] = {"url": ii["url"], "pagina": ii["descriptionurl"], "licenza": lic, "w": ii["width"], "h": ii["height"]}
    nome = re.search(r"6540719-(.+)$", t).group(1)
    for tentativo in range(6):
        time.sleep(20 * (tentativo + 1))
        b = S.get(ii["url"], timeout=300)
        if b.ok and b.content[:3] == b"\xff\xd8\xff":
            (out / nome).write_bytes(b.content)
            print(nome, len(b.content))
            break
        print("riprovo", nome, b.status_code)
(out / "carte.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
