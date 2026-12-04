"""Costanti condivise della pipeline."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
RAW = DATA / "raw"
PROCESSED = DATA / "processed"
STAGING = DATA / "staging"
BACKUP = DATA / "backup"
MANIFESTS = DATA / "manifests"
VALIDATION = DATA / "validation"
PUBLIC_DATA = ROOT / "public" / "data"

ISTAT_COMUNE_VENEZIA = "027042"

# Sistema metrico per i calcoli di superficie: ETRS89 / UTM 33N (EPSG:25833) copre il Veneto
# orientale; per Venezia (12,3° E) la deformazione areale è trascurabile rispetto alla
# risoluzione delle fonti. Vedi METHODOLOGY.md.
CRS_CALCOLO = "EPSG:25833"
CRS_WEB = "EPSG:4326"

_SAFE = re.compile(r"[^A-Za-z0-9._-]")


def safe_name(name: str) -> str:
    """Nome di file sicuro: niente separatori di percorso né '..' (contro il path traversal)."""
    cleaned = _SAFE.sub("_", name).lstrip(".")
    if not cleaned or cleaned in (".", ".."):
        raise ValueError(f"nome non valido: {name!r}")
    return cleaned[:150]
