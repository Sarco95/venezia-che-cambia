"""Fogli di provini del catalogo fotografico, per la revisione visiva prima della pubblicazione.

Uso: python scripts/etl/provini.py [cartella di uscita]
Ogni riga è un luogo; sotto ogni immagine: numero, anno, «v» se trovata per vicinanza. Le
immagini da scartare vanno in data/manifests/foto-escluse.json con il loro titolo e il motivo.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

RADICE = Path(__file__).resolve().parents[2]


def main(uscita: Path) -> None:
    d = json.loads((RADICE / "public/images/catalogo/indice.json").read_text())
    escluse = set(json.loads((RADICE / "data/manifests/foto-escluse.json").read_text())["escluse"])
    uscita.mkdir(parents=True, exist_ok=True)
    w, h, per = 190, 150, 6
    luoghi = d["luoghi"]
    for s in range(0, len(luoghi), per):
        gruppo = luoghi[s : s + per]
        img = Image.new("RGB", (w * 10 + 140, h * len(gruppo)), "white")
        dr = ImageDraw.Draw(img)
        for r, l in enumerate(gruppo):
            dr.text((4, r * h + 60), l["id"][:20], fill="black")
            for c, fid in enumerate(l["foto"]):
                f = d["foto"][fid]
                im = Image.open(RADICE / "public" / f["file_piccolo"].lstrip("/")).convert("RGB")
                im.thumbnail((w - 4, h - 20))
                img.paste(im, (140 + c * w, r * h))
                segno = " SCARTATA" if f["titolo"] in escluse else ""
                v = " v" if f.get("vicinanza_m") else ""
                dr.text((140 + c * w, r * h + h - 16), f"{fid[-2:]} {f['anno']}{v}{segno}", fill="red")
        img.save(uscita / f"provini-{s // per:02d}.jpg", quality=80)


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "provini"))
