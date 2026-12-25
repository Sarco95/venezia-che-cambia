"""Test della pipeline: funzioni pure e controlli di sicurezza."""
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts" / "etl"))

from config import safe_name  # noqa: E402
from download import DownloadError, check_signature  # noqa: E402
from sources import FONTI, GHSL_EPOCHE, GHSL_NATURA  # noqa: E402


def test_safe_name_blocca_path_traversal():
    assert "/" not in safe_name("../../etc/passwd")
    assert not safe_name("../x").startswith(".")
    with pytest.raises(ValueError):
        safe_name("..")


def test_html_al_posto_di_zip_viene_rifiutato(tmp_path):
    f = tmp_path / "finto.zip"
    f.write_bytes(b"<!DOCTYPE html><html><body>errore</body></html>")
    with pytest.raises(DownloadError):
        check_signature(f, "zip")


def test_html_al_posto_di_csv_viene_rifiutato(tmp_path):
    f = tmp_path / "x.csv"
    f.write_text("<html><head></head></html>")
    with pytest.raises(DownloadError):
        check_signature(f, "csv")


def test_zip_valido_accettato(tmp_path):
    import zipfile
    f = tmp_path / "ok.zip"
    with zipfile.ZipFile(f, "w") as z:
        z.writestr("a.txt", "x")
    check_signature(f, "zip")


def test_natura_ghsl_completa_e_dichiarata():
    assert set(GHSL_NATURA) == set(GHSL_EPOCHE)
    assert GHSL_NATURA[2025] == "proiezione" and GHSL_NATURA[2030] == "proiezione"
    assert {a for a, n in GHSL_NATURA.items() if n == "osservazione"} == {1975, 1990, 2000}


def test_fonti_non_redistribuibili_marcate():
    ids = {f["id"]: f for f in FONTI}
    assert ids["rv-ortofoto"]["redistribuibile"] is False
    for f in FONTI:
        assert f["licenza"] and f["attribuzione"] and f["url_pagina"].startswith("https://")


def test_manifest_pubblicato_coerente():
    m = json.loads((Path(__file__).resolve().parents[2] / "public" / "data" / "manifest.json").read_text())
    fonti = {f["id"]: f for f in m["fonti"]}
    for layer in m["layers"]:
        for fid in layer["fonti"]:
            assert fonti[fid]["redistribuibile"]
        anni = [i["anno"] for i in layer["istanti"]]
        assert anni == sorted(set(anni))


def test_indicatori_somma_municipalita_uguale_comune():
    ind = json.loads((Path(__file__).resolve().parents[2] / "public" / "data" / "indicatori.json").read_text())
    munic = [v for v in ind.values() if v["tipo"] == "municipalita"]
    assert len(munic) == 6
    assert abs(sum(v["area_km2"] for v in munic) - ind["comune"]["area_km2"]) < 0.05
    for i, punto in enumerate(ind["comune"]["ghsl"]):
        somma = sum(v["ghsl"][i]["edificato_m2"] for v in munic)
        assert abs(somma - punto["edificato_m2"]) <= max(10, 0.001 * punto["edificato_m2"])


def test_ispra_stock_coerenti_con_flussi():
    ind = json.loads((Path(__file__).resolve().parents[2] / "public" / "data" / "indicatori.json").read_text())
    isp = ind["comune"]["ispra"]
    stock = {int(k): v for k, v in isp["stock_ettari"].items()}
    for f in isp["flussi"]:
        if f["voce"] == "Incremento netto" and f["da"] in stock and f["a"] in stock:
            assert abs((stock[f["a"]] - stock[f["da"]]) - f["ettari"]) < 0.02


def test_regressione_blocca_livelli_spariti(tmp_path):
    """Un dataset nuovo senza livelli già pubblicati non deve passare la validazione."""
    from validate import regressioni

    prec, nuovo = tmp_path / "prec", tmp_path / "nuovo"
    for d in (prec, nuovo):
        d.mkdir()
    (prec / "ind.json").write_text(json.dumps({"comune": {"ghsl": [1], "ccs": [2]}}))
    (nuovo / "ind.json").write_text(json.dumps({"comune": {"ccs": [2]}}))
    vecchio = {"layers": [{"id": "edificato-ghsl"}, {"id": "landsat"}], "indicatori": "ind.json"}
    m = {"layers": [{"id": "landsat"}], "indicatori": "ind.json"}
    errori = regressioni(m, nuovo, vecchio, prec)
    assert any("edificato-ghsl" in e for e in errori)
    assert any("comune.ghsl" in e for e in errori)
    assert regressioni(vecchio, prec, vecchio, prec) == []
