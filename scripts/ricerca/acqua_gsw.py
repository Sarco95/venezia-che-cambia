"""JRC Global Surface Water (1984–2021): legge solo la finestra del Comune dal tile 10E_50N."""
import json
import sys
from pathlib import Path

import numpy as np
import rasterio
from rasterio.windows import from_bounds

out = Path(sys.argv[1])
B = (12.17, 45.18, 12.60, 45.58)
base = "https://storage.googleapis.com/global-surface-water/downloads2021"
rep = {}
for nome, url in {
    "transitions": f"{base}/transitions/transitions_10E_50Nv1_4_2021.tif",
    "change": f"{base}/change/change_10E_50Nv1_4_2021.tif",
    "occurrence": f"{base}/occurrence/occurrence_10E_50Nv1_4_2021.tif",
}.items():
    try:
        with rasterio.open("/vsicurl/" + url) as src:
            w = from_bounds(*B, transform=src.transform)
            a = src.read(1, window=w)
            prof = src.profile | {"height": a.shape[0], "width": a.shape[1],
                                  "transform": src.window_transform(w), "compress": "deflate"}
            prof.pop("blockxsize", None); prof.pop("blockysize", None); prof["tiled"] = False
            with rasterio.open(out / f"gsw_{nome}.tif", "w", **prof) as dst:
                dst.write(a, 1)
            v, c = np.unique(a, return_counts=True)
            rep[nome] = {"shape": a.shape, "valori": {int(x): int(y) for x, y in zip(v, c)},
                         "crs": str(src.crs), "res": src.res}
    except Exception as e:  # noqa: BLE001
        rep[nome] = {"errore": repr(e)}
(out / "gsw.json").write_text(json.dumps(rep, indent=1))
print(rep)
