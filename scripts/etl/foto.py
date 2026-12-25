"""Catalogo fotografico dei luoghi da Wikimedia Commons, con licenze verificate.

Due fasi, eseguite sui runner di GitHub Actions (lo spazio di lavoro non raggiunge Commons):

  scopri       per ogni luogo di data/manifests/luoghi.json cerca le categorie Commons pertinenti
               e ne riporta numero di file e collegamento Wikidata (per la revisione umana);
  acquisisci   per le categorie scelte in data/manifests/foto-categorie.json raccoglie i file,
               scarta quelli senza licenza libera, legge autore, data e coordinate, sceglie le
               fotografie che coprono più epoche, scarica le miniature in WebP e scrive
               public/images/catalogo/indice.json.

Principi (CLAUDE.md): solo materiale con licenza libera letta dalla API (pubblico dominio, CC0,
CC BY, CC BY-SA); nessuna data inventata: se manca la data di scatto si usa l'anno indicato nel
nome della categoria o del file e lo si dichiara «stimato»; senza alcun indizio la data è
«sconosciuta». Le coordinate del luogo vengono da Wikidata (CC0) quando esistono.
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

UA = "VeneziaCheCambia/1.0 (atlante civico; https://github.com/Sarco95/venezia-che-cambia)"
API = "https://commons.wikimedia.org/w/api.php"
WD = "https://www.wikidata.org/w/api.php"
RADICE = Path(__file__).resolve().parents[2]
LICENZE = re.compile(r"^(public domain|pd\b|cc0|cc by(-sa)? [1-4]\.\d)", re.I)
STORICO = re.compile(r"(histor|old |postcard|photochrom|[12][0-9]{3}s?\b|\bin the [12][0-9]{3}s|paolo monti|naya|alinari|ponti)", re.I)
MIME = {"image/jpeg", "image/png", "image/tiff"}
ANNO = re.compile(r"\b(1[89][0-9]{2}|20[0-2][0-9])\b")


def _get(url: str, tentativi: int = 4) -> bytes:
    for k in range(tentativi):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception:  # noqa: BLE001 — rete instabile: si riprova con attesa crescente
            if k == tentativi - 1:
                raise
            time.sleep(2 + 3 * k)
    raise RuntimeError("irraggiungibile")


def api(params: dict, base: str = API) -> dict:
    """Richiesta alla API con pause di cortesia; errori temporanei (limiti di frequenza) riprovati."""
    q = urllib.parse.urlencode({**params, "format": "json", "formatversion": 2, "maxlag": 5})
    for k in range(6):
        time.sleep(0.6 + 2 * k * k)
        r = json.loads(_get(f"{base}?{q}"))
        if "error" not in r:
            r.setdefault("query", {})
            return r
        print("  API:", r["error"].get("code"), r["error"].get("info", "")[:120], flush=True)
    raise RuntimeError(f"API non disponibile: {r['error']}")


def testo(v: str | None) -> str:
    if not v:
        return ""
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", v))).strip()


# ------------------------------------------------------------------------------------------ scopri
def scopri(luoghi: list[dict]) -> dict:
    out: dict = {}
    for l in luoghi:
        r = api({"action": "query", "list": "search", "srnamespace": 14, "srsearch": l["termini"], "srlimit": 8})
        cats = [h["title"] for h in r["query"].get("search", [])]
        info = {}
        if cats:
            ci = api({"action": "query", "titles": "|".join(cats), "prop": "categoryinfo|pageprops", "ppprop": "wikibase_item"})
            for p in ci["query"].get("pages", []):
                info[p["title"]] = {
                    "file": p.get("categoryinfo", {}).get("files", 0),
                    "sottocategorie": p.get("categoryinfo", {}).get("subcats", 0),
                    "wikidata": p.get("pageprops", {}).get("wikibase_item"),
                }
        out[l["id"]] = {"nome": l["nome"], "categorie": [{"titolo": c, **info.get(c, {})} for c in cats]}
        print(l["id"], [(c, info.get(c, {}).get("file")) for c in cats[:4]], flush=True)
    return out


# -------------------------------------------------------------------------------------- acquisisci
def membri(cat: str, tipo: str, limite: int) -> list[str]:
    titoli, cont = [], {}
    while len(titoli) < limite:
        r = api({"action": "query", "list": "categorymembers", "cmtitle": cat, "cmtype": tipo, "cmlimit": 200, **cont})
        titoli += [m["title"] for m in r["query"].get("categorymembers", [])]
        if "continue" not in r:
            break
        cont = r["continue"]
    return titoli[:limite]


def metadati(titoli: list[str]) -> list[dict]:
    out = []
    for i in range(0, len(titoli), 40):
        r = api({
            "action": "query", "titles": "|".join(titoli[i:i + 40]), "prop": "imageinfo|coordinates",
            "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 1600,
        })
        for p in r["query"].get("pages", []):
            ii = (p.get("imageinfo") or [None])[0]
            if not ii or ii.get("mime") not in MIME:
                continue
            md = ii.get("extmetadata", {})
            val = lambda k: (md.get(k) or {}).get("value")  # noqa: E731
            lic = testo(val("LicenseShortName"))
            if not LICENZE.match(lic):
                continue
            if min(ii.get("width", 0), ii.get("height", 0)) < 600:
                continue
            coord = (p.get("coordinates") or [None])[0]
            out.append({
                "titolo": p["title"],
                "pagina": ii["descriptionurl"],
                "url": ii["url"],
                "miniatura": ii.get("thumburl") or ii["url"],
                "larghezza": ii["width"],
                "altezza": ii["height"],
                "autore": testo(val("Artist")) or "autore non indicato",
                "licenza": lic,
                "url_licenza": val("LicenseUrl"),
                "data_originale": testo(val("DateTimeOriginal")) or None,
                "descrizione": testo(val("ImageDescription"))[:300] or None,
                "categorie_file": testo(val("Categories")),
                "lat": coord["lat"] if coord else None,
                "lng": coord["lon"] if coord else None,
            })
    return out


def datazione(f: dict, cat: str) -> tuple[int | None, str]:
    """Anno e attendibilità: dalla data di scatto, poi dal nome della categoria o del file."""
    d = f.get("data_originale") or ""
    m = ANNO.search(d)
    if m and not re.search(r"(upload|caricat)", d, re.I):
        return int(m.group(1)), "data di scatto indicata dall'autore"
    for fonte, testo_ in (("categoria", cat), ("titolo del file", f["titolo"]), ("categorie del file", f.get("categorie_file", ""))):
        m = ANNO.search(testo_ or "")
        if m:
            return int(m.group(1)), f"anno stimato dal {fonte}" if fonte != "categorie del file" else "anno stimato dalle categorie del file"
    return None, "data sconosciuta"


def storiche_vicine(lat: float, lng: float, raggio: int, prima_del: int) -> list[str]:
    """File geolocalizzati entro il raggio (m) dal luogo: candidati per le immagini storiche."""
    r = api({"action": "query", "list": "geosearch", "gscoord": f"{lat}|{lng}", "gsradius": raggio,
             "gsnamespace": 6, "gslimit": 500})
    return [g["title"] for g in r["query"].get("geosearch", [])]


def scegli(foto: list[dict], n: int) -> list[dict]:
    """Fino a n fotografie distribuite nel tempo: le più antiche, le più recenti, e il resto in mezzo."""
    datate = sorted([f for f in foto if f["anno"]], key=lambda f: f["anno"])
    senza = [f for f in foto if not f["anno"]]
    if len(datate) <= n:
        return datate + senza[: max(0, n - len(datate))]
    scelte = [datate[round(i * (len(datate) - 1) / (n - 1))] for i in range(n)]
    visti, unici = set(), []
    for f in scelte:
        if f["titolo"] not in visti:
            visti.add(f["titolo"])
            unici.append(f)
    return unici


def wikidata(qid: str | None) -> dict:
    if not qid:
        return {}
    e = api({"action": "wbgetentities", "ids": qid, "props": "claims|labels|descriptions", "languages": "it|en"}, WD)["entities"][qid]
    tema = (e.get("claims", {}).get("P301") or [{}])[0].get("mainsnak", {}).get("datavalue", {}).get("value", {}).get("id")
    if tema:
        e = api({"action": "wbgetentities", "ids": tema, "props": "claims|labels|descriptions", "languages": "it|en"}, WD)["entities"][tema]
        qid = tema
    c = (e.get("claims", {}).get("P625") or [{}])[0].get("mainsnak", {}).get("datavalue", {}).get("value")
    return {
        "wikidata": qid,
        "descrizione_wikidata": (e.get("descriptions", {}).get("it") or {}).get("value"),
        "lat": c["latitude"] if c else None,
        "lng": c["longitude"] if c else None,
    }


def escluse() -> set[str]:
    """Immagini scartate dalla revisione visiva (data/manifests/foto-escluse.json)."""
    f = RADICE / "data/manifests/foto-escluse.json"
    return set(json.loads(f.read_text())["escluse"]) if f.exists() else set()


def fissate_dai_confronti() -> dict[str, list[str]]:
    """Le immagini usate nei confronti curati (src/content/confronti.ts) restano nel catalogo."""
    src = RADICE / "src/content/confronti.ts"
    if not src.exists():
        return {}
    out: dict[str, list[str]] = {}
    for m in re.finditer(r"luogo:\s*'([^']+)'(.*?)(?=luogo:|\Z)", src.read_text(), re.S):
        trovati = re.findall(r"'(File:[^']+)'|\"(File:[^\"]+)\"", m.group(2))
        out.setdefault(m.group(1), []).extend(a or b for a, b in trovati)
    return out


def acquisisci(luoghi: list[dict], scelta: dict, dest: Path, per_luogo: int) -> int:
    from PIL import Image, ImageOps

    tmp = dest.with_name(dest.name + ".tmp")
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir(parents=True)
    indice: dict = {"luoghi": [], "foto": {}}
    totale = 0
    for l in luoghi:
        voci = scelta.get(l["id"], [])
        cats = [v.lstrip("+") for v in voci]
        if not cats:
            continue
        raccolte: dict[str, dict] = {}
        for voce in voci:
            # «+Categoria»: anche tutte le sottocategorie dirette (luoghi con poche foto in radice)
            tutte = voce.startswith("+")
            cat = voce.lstrip("+")
            elenco = [(cat, t) for t in membri(cat, "file", 300)]
            # sottocategorie storiche (anni, decenni, cartoline, fotografie antiche) a un livello
            for sc in membri(cat, "subcat", 100):
                if (tutte and not re.search(r"(people|births|deaths|burials|glassware|lace|museum|ships?\b)", sc, re.I)) or STORICO.search(sc):
                    elenco += [(sc, t) for t in membri(sc, "file", 120)]
            per_titolo = {t: c for c, t in elenco}
            for f in metadati(list(per_titolo)):
                c = per_titolo.get(f["titolo"], cat)
                f["anno"], f["datazione"] = datazione(f, c)
                f["categoria"] = c
                raccolte.setdefault(f["titolo"], f)
        # immagini storiche geolocalizzate nei dintorni (raggio dichiarato nella didascalia)
        raggio = int(scelta.get("_raggio", 300))
        try:
            vicine = [x for x in storiche_vicine(l["lat"], l["lng"], raggio, 1990) if x not in raccolte]
            for f in metadati(vicine):
                f["anno"], f["datazione"] = datazione(f, "")
                if f["anno"] and f["anno"] < 1990:
                    f["categoria"] = f"entro {raggio} m dal luogo (coordinate della fotografia)"
                    f["vicinanza_m"] = raggio
                    raccolte.setdefault(f["titolo"], f)
        except Exception as e:  # noqa: BLE001 — la ricerca geografica è un'aggiunta, non un requisito
            print("  ricerca geografica non riuscita:", e)
        fisse = set(scelta.get("_fisse", {}).get(l["id"], [])) | set(fissate_dai_confronti().get(l["id"], []))
        mancanti = [x for x in fisse if x not in raccolte]
        for f in metadati(mancanti) if mancanti else []:
            f["anno"], f["datazione"] = datazione(f, "")
            f["categoria"] = "scelta per un confronto curato"
            raccolte.setdefault(f["titolo"], f)
        for x in escluse():
            raccolte.pop(x, None)
        tutte = list(raccolte.values())
        vecchie = [f for f in tutte if f["anno"] and f["anno"] < 1990 and f["titolo"] not in fisse]
        recenti = [f for f in tutte if f not in vecchie and f["titolo"] not in fisse]
        obbligate = [f for f in tutte if f["titolo"] in fisse]
        n_vecchie = min(len(vecchie), max(2, per_luogo // 2))
        scelte = obbligate + scegli(vecchie, n_vecchie) + scegli(recenti, max(0, per_luogo - n_vecchie - len(obbligate)))
        wd = {}
        try:
            info = api({"action": "query", "titles": cats[0], "prop": "pageprops", "ppprop": "wikibase_item"})
            wd = wikidata(info["query"]["pages"][0].get("pageprops", {}).get("wikibase_item"))
        except Exception as e:  # noqa: BLE001 — Wikidata facoltativo
            print("  wikidata non letto:", e)
        ids = []
        for k, f in enumerate(scelte):
            fid = f"{l['id']}-{k + 1:02d}"
            try:
                img = Image.open(io.BytesIO(_get(f["miniatura"])))
                img = ImageOps.exif_transpose(img).convert("RGB")
                grande = img.copy()
                grande.thumbnail((1400, 1400))
                grande.save(tmp / f"{fid}.webp", "WEBP", quality=74, method=5)
                piccola = img.copy()
                piccola.thumbnail((560, 560))
                piccola.save(tmp / f"{fid}-p.webp", "WEBP", quality=72, method=5)
            except Exception as e:  # noqa: BLE001 — un file non scaricabile si salta, non si sostituisce
                print("  saltata", f["titolo"], e)
                continue
            del f["miniatura"]
            f.update(id=fid, luogo=l["id"], file=f"/images/catalogo/{fid}.webp", file_piccolo=f"/images/catalogo/{fid}-p.webp",
                     w=grande.width, h=grande.height, wp=piccola.width, hp=piccola.height)
            indice["foto"][fid] = f
            ids.append(fid)
            totale += 1
        anni = sorted(indice["foto"][i]["anno"] for i in ids if indice["foto"][i]["anno"])
        indice["luoghi"].append({
            **{k: l[k] for k in ("id", "nome", "municipalita", "tema")},
            "lat": wd.get("lat") or l["lat"], "lng": wd.get("lng") or l["lng"],
            "coordinate_da": "Wikidata" if wd.get("lat") else "posizione indicativa del luogo",
            "wikidata": wd.get("wikidata"), "descrizione_wikidata": wd.get("descrizione_wikidata"),
            "categorie": cats, "foto": ids, "anni": anni,
        })
        print(f"{l['id']}: {len(raccolte)} con licenza libera, {len(ids)} scelte, anni {anni[:1]}–{anni[-1:]}", flush=True)
    if totale == 0:
        shutil.rmtree(tmp)
        return 1
    (tmp / "indice.json").write_text(json.dumps(indice, ensure_ascii=False, indent=1))
    if dest.exists():
        shutil.rmtree(dest)
    tmp.rename(dest)
    print("fotografie:", totale, "luoghi:", len(indice["luoghi"]))
    return 0


def main(argv: list[str]) -> int:
    modo = argv[1] if len(argv) > 1 else "scopri"
    luoghi = json.loads((RADICE / "data/manifests/luoghi.json").read_text())
    if modo == "scopri":
        out = Path(argv[2] if len(argv) > 2 else "foto-out")
        out.mkdir(parents=True, exist_ok=True)
        # raccolte storiche trasversali, da distribuire poi sui luoghi
        extra = [{"id": f"_raccolta-{i}", "nome": q, "termini": q} for i, q in enumerate([
            "Paolo Monti Venezia", "Paolo Monti Mestre", "Paolo Monti Marghera", "History of Mestre",
            "Old photographs of Venice", "Postcards of Venice", "Postcards of Mestre", "History of Marghera",
            "Lido di Venezia history", "Carlo Naya photographs", "Photochrom Venice", "Venice in the 1950s",
            "Mestre in the 20th century", "Porto Marghera history", "Aerial photographs of Venice",
        ])]
        (out / "scoperta.json").write_text(json.dumps(scopri(luoghi + extra), ensure_ascii=False, indent=1))
        return 0
    scelta = json.loads((RADICE / "data/manifests/foto-categorie.json").read_text())
    return acquisisci(luoghi, scelta, RADICE / "public/images/catalogo", per_luogo=int(scelta.get("_per_luogo", 8)))


if __name__ == "__main__":
    sys.exit(main(sys.argv))
