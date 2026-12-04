"""Elenco dei file da scaricare, derivato dal registro delle fonti.

Ogni voce: (id_fonte, url, nome_file, formato). Solo URL verificati dal censimento o
dalla sonda; i file del Comune di Venezia non compaiono perché il sito comunale è protetto
da un sistema anti-bot (vedi DATA_AUDIT.md): vanno caricati a mano in data/manual/.
"""

from __future__ import annotations

from sources import GHSL_EPOCHE, GHSL_FTP, GHSL_TILES

DOWNLOADS: list[tuple[str, str, str, str]] = []

for anno in GHSL_EPOCHE:
    for tile in GHSL_TILES:
        base = f"GHS_BUILT_S_E{anno}_GLOBE_R2023A_54009_100"
        DOWNLOADS.append((
            "ghsl-built-s",
            f"{GHSL_FTP}/GHS_BUILT_S_GLOBE_R2023A/{base}/V1-0/tiles/{base}_V1_0_{tile}.zip",
            f"{base}_V1_0_{tile}.zip",
            "zip",
        ))
        base = f"GHS_POP_E{anno}_GLOBE_R2023A_54009_100"
        DOWNLOADS.append((
            "ghsl-pop",
            f"{GHSL_FTP}/GHS_POP_GLOBE_R2023A/{base}/V1-0/tiles/{base}_V1_0_{tile}.zip",
            f"{base}_V1_0_{tile}.zip",
            "zip",
        ))

DOWNLOADS += [
    ("ghsl-age",
     f"{GHSL_FTP}/GHS_AGE_GLOBE_R2025A/V1-0/GHS_AGE_1975052020_GLOBE_R2025A_54009_100_V1_0.zip",
     "GHS_AGE_1975052020_GLOBE_R2025A_54009_100_V1_0.zip", "zip"),
    ("ispra-consumo-suolo-2026",
     "https://www.snpambiente.it/wp-content/uploads/2026/10/consumo_suolo_2026_dati_principali-1.xlsx",
     "consumo_suolo_2026_dati_principali.xlsx", "xlsx"),
    ("istat-confini",
     "https://www.istat.it/storage/cartografia/confini_amministrativi/non_generalizzati/2026/Limiti01012026.zip",
     "Limiti01012026.zip", "zip"),
    ("istat-basi-2021",
     "https://esploradati.istat.it/databrowser/DWL/PERMPOP/SUBCOM/Comuni_2021.zip",
     "Comuni_2021.zip", "zip"),
    ("istat-basi-2021",
     "https://www.istat.it/wp-content/uploads/2025/04/ASC_21.zip",
     "ASC_21.zip", "zip"),
    ("istat-basi-2011",
     "https://www.istat.it/storage/cartografia/basi_territoriali/aree-subcomunali-xls-shp/ASC2011_WGS84.zip",
     "ASC2011_WGS84.zip", "zip"),
]

# Carta di copertura del suolo: WFS con filtro sul riquadro del Comune (EPSG:4326, ordine lat/lon
# per WFS 2.0 con urn). Si usa WFS 1.0.0 che accetta bbox in ordine x,y nel CRS del layer.
CCS_LAYERS = {
    2007: "rv:c0506111_ccs2007splus_v2",
    2012: "rv:c0506121_ccs2012s",
    2015: "rv:c0506141_ccs2015",
    2018: "rv:c0506151_ccs2018",
    2020: "rv:c0506161_ccs2020",
    2021: "rv:c0506171_ccs2021",
    2022: "rv:c0506181_ccs2022",
    2023: "rv:c0506191_ccs2023",
}
WFS = "https://idt2-geoserver.regione.veneto.it/geoserver/wfs"
BBOX_4326 = (12.17, 45.18, 12.60, 45.58)
for anno, layer in CCS_LAYERS.items():
    w, s, e, n = BBOX_4326
    DOWNLOADS.append((
        "rv-ccs",
        f"{WFS}?service=WFS&version=1.0.0&request=GetFeature&typeName={layer}"
        f"&outputFormat=SHAPE-ZIP&srsName=EPSG:4326&bbox={w},{s},{e},{n},EPSG:4326",
        f"ccs_{anno}.zip",
        "zip",
    ))
