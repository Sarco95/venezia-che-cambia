"""Pubblicazione atomica: data/staging/data → public/data, con copia di sicurezza.

Si esegue solo dopo validate. La versione precedente resta in data/backup/<timestamp>
e, nel repository, nella cronologia Git (rollback: `git revert` del commit dei dati).
"""

from __future__ import annotations

import json
import shutil
from datetime import datetime, timezone

from config import BACKUP, PUBLIC_DATA, STAGING
from validate import controlla


def main() -> int:
    errori = controlla()
    if errori:
        print("pubblicazione annullata: validazione non superata")
        return 1
    nuovo = STAGING / "data"
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    tmp = PUBLIC_DATA.with_name(f".data-{stamp}")
    shutil.copytree(nuovo, tmp)
    if PUBLIC_DATA.exists():
        BACKUP.mkdir(parents=True, exist_ok=True)
        PUBLIC_DATA.rename(BACKUP / stamp)
    tmp.rename(PUBLIC_DATA)  # rinomina nello stesso filesystem: atomica
    m = json.loads((PUBLIC_DATA / "manifest.json").read_text())
    print(f"pubblicato: {len(m['layers'])} layer, {len(m['fonti'])} fonti (build {m['build_id']})")
    return 0
