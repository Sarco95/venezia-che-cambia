"""Originali delle fotografie scelte per la scheda del ponte in ferro degli Scalzi."""
import sys
import time
from pathlib import Path

import requests

S = requests.Session()
S.headers["User-Agent"] = "VeneziaCheCambia/0.3 (progetto civico; github.com/Sarco95/venezia-che-cambia)"
API = "https://commons.wikimedia.org/w/api.php"
out = Path(sys.argv[1])
for t, nome in [("File:Venezia-Murano-Burano, Venezia, Italy - panoramio (116).jpg", "oggi.jpg"),
                ("File:S03 06 01 027 image 3360.jpg", "goodyear.jpg"),
                ("File:Scalzi in costruzione.jpg", "costruzione.jpg")]:
    ii = S.get(API, params={"action": "query", "titles": t, "prop": "imageinfo", "iiprop": "url", "iiurlwidth": 2000,
                            "format": "json", "formatversion": 2}, timeout=60).json()["query"]["pages"][0]["imageinfo"][0]
    for _ in range(5):
        b = S.get(ii.get("thumburl") or ii["url"], timeout=120)
        if b.ok and b.content[:2] == b"\xff\xd8":
            (out / nome).write_bytes(b.content)
            print(nome, len(b.content))
            break
        time.sleep(15)
    time.sleep(3)
