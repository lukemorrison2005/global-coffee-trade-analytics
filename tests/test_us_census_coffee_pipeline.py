import argparse
import json
from datetime import datetime, timezone

import pandas as pd
import pytest

from scripts import us_census_coffee_pipeline as pipe


class _Response:
    def __init__(self, status_code=200, payload=None, text="", json_error=None):
        self.status_code = status_code
        self._payload = payload
        self.text = text
        self._json_error = json_error

    def json(self):
        if self._json_error is not None:
            raise self._json_error
        return self._payload


class _Session:
    def __init__(self, responses):
        self.responses = list(responses)

    def get(self, endpoint, params=None, timeout=None):
        if not self.responses:
            raise RuntimeError("No more fake responses available")
        return self.responses.pop(0)


def _args(**kwargs):
    defaults = {
        "start_year": 2020,
        "end_year": 2021,
        "coffee_codes": ["0901"],
        "api_key": None,
        "include_current_year": False,
    }
    defaults.update(kwargs)
    return argparse.Namespace(**defaults)


def test_to_snake_case_normalizes_symbols_and_spacing():
    assert pipe._to_snake_case(" GEN_VAL-MO ") == "gen_val_mo"


def test_coalesce_columns_uses_first_non_empty_candidate():
    df = pd.DataFrame(
        {
            "a": ["", None, "x"],
            "b": ["v1", "v2", ""],
            "c": ["z1", "z2", "z3"],
        }
    )
    result = pipe._coalesce_columns(df, ["a", "b", "c"])
    assert result.tolist() == ["v1", "v2", "x"]


def test_validate_args_rejects_invalid_year_order():
    with pytest.raises(ValueError, match="start-year must be <= end-year"):
        pipe.validate_args(_args(start_year=2022, end_year=2021))


def test_validate_args_rejects_nondigit_hs_code():
    with pytest.raises(ValueError, match="Invalid HS code"):
        pipe.validate_args(_args(coffee_codes=["09A1"]))


def test_validate_args_requires_include_current_year_flag():
    current_year = datetime.now(timezone.utc).year
    with pytest.raises(ValueError, match="include-current-year"):
        pipe.validate_args(_args(start_year=current_year - 1, end_year=current_year))


def test_fetch_records_returns_empty_on_204():
    client = pipe.CensusTradeClient(None, 5, 0, 0.1, "ua")
    client.session = _Session([_Response(status_code=204)])

    rows = client.fetch_records(
        endpoint=pipe.IMPORTS_ENDPOINT,
        flow="import",
        hs_code="0901",
        hs_level="HS4",
        year=2023,
        month=1,
    )
    assert rows == []
    assert client.calls_attempted == 1
    assert client.calls_no_content == 1


def test_fetch_records_falls_back_after_failure_and_invalid_json():
    bad_json_err = json.JSONDecodeError("bad", "", 0)
    client = pipe.CensusTradeClient(None, 5, 0, 0.1, "ua")
    client.session = _Session(
        [
            _Response(status_code=500, text="boom"),
            _Response(status_code=200, json_error=bad_json_err),
            _Response(
                status_code=200,
                payload=[
                    ["CTY_CODE", "CTY_NAME", "I_COMMODITY", "GEN_VAL_MO"],
                    ["1220", "Canada", "0901", "100"],
                ],
            ),
        ]
    )

    rows = client.fetch_records(
        endpoint=pipe.IMPORTS_ENDPOINT,
        flow="import",
        hs_code="0901",
        hs_level="HS4",
        year=2023,
        month=1,
    )

    assert rows == [
        {"CTY_CODE": "1220", "CTY_NAME": "Canada", "I_COMMODITY": "0901", "GEN_VAL_MO": "100"}
    ]
    assert client.calls_attempted == 3


def test_fetch_records_raises_when_all_profiles_fail():
    client = pipe.CensusTradeClient(None, 5, 0, 0.1, "ua")
    client.session = _Session(
        [
            _Response(status_code=500, text="e1"),
            _Response(status_code=400, text="e2"),
            _Response(status_code=503, text="e3"),
        ]
    )

    with pytest.raises(RuntimeError, match="All request profiles failed"):
        client.fetch_records(
            endpoint=pipe.IMPORTS_ENDPOINT,
            flow="import",
            hs_code="0901",
            hs_level="HS4",
            year=2023,
            month=1,
        )


def test_build_monthly_clean_filters_aggregates_and_dedupes_keep_last():
    raw = pd.DataFrame(
        [
            {
                "FLOW": "import",
                "time": "2023-01",
                "CTY_CODE": "1.0",
                "CTY_NAME": "Country A",
                "I_COMMODITY": "0901.0",
                "GEN_VAL_MO": "100",
                "GEN_QY1_MO": "10",
                "GEN_QY1_MO_FLAG": "",
                "UNIT_QY1": "KG",
                "COMM_LVL": "HS4",
                "REQUEST_HS_CODE": "0901",
                "REQUEST_HS_LEVEL": "HS4",
            },
            {
                "FLOW": "import",
                "time": "2023-01",
                "CTY_CODE": "1.0",
                "CTY_NAME": "Country A",
                "I_COMMODITY": "0901.0",
                "GEN_VAL_MO": "140",
                "GEN_QY1_MO": "12",
                "GEN_QY1_MO_FLAG": "",
                "UNIT_QY1": "KG",
                "COMM_LVL": "HS4",
                "REQUEST_HS_CODE": "0901",
                "REQUEST_HS_LEVEL": "HS4",
            },
            {
                "FLOW": "export",
                "time": "2023-01",
                "CTY_CODE": "0000",
                "CTY_NAME": "Total All Countries",
                "E_COMMODITY": "0901",
                "ALL_VAL_MO": "999",
                "QTY_1_MO": "30",
                "QTY_1_MO_FLAG": "",
                "UNIT_QY1": "KG",
                "COMM_LVL": "HS4",
                "REQUEST_HS_CODE": "0901",
                "REQUEST_HS_LEVEL": "HS4",
            },
        ]
    )

    clean = pipe.build_monthly_clean(raw)

    assert len(clean) == 1
    row = clean.iloc[0]
    assert row["partner_code"] == "0001"
    assert row["hs_code"] == "0901"
    assert row["value_usd"] == 140


def test_build_monthly_clean_supports_request_year_month_fallback():
    raw = pd.DataFrame(
        [
            {
                "FLOW": "export",
                "REQUEST_YEAR": "2022",
                "REQUEST_MONTH": "03",
                "CTY_CODE": "1220",
                "CTY_NAME": "Canada",
                "E_COMMODITY": "0901",
                "ALL_VAL_MO": "222",
                "QTY_1_MO": "5",
                "QTY_1_MO_FLAG": "",
                "UNIT_QY1": "KG",
                "COMM_LVL": "HS4",
                "REQUEST_HS_CODE": "0901",
                "REQUEST_HS_LEVEL": "HS4",
            }
        ]
    )

    clean = pipe.build_monthly_clean(raw)
    assert len(clean) == 1
    assert int(clean.iloc[0]["year"]) == 2022
    assert int(clean.iloc[0]["month"]) == 3


def test_build_yearly_panel_builds_partner_year_matrix_and_flags():
    monthly = pd.DataFrame(
        [
            {
                "flow": "import",
                "hs_code": "0901",
                "partner_code": "1220",
                "partner_name": "Canada",
                "year": 2022,
                "month": 1,
                "value_usd": 100.0,
                "quantity_1": 1.0,
                "quantity_1_flag": "",
            },
            {
                "flow": "import",
                "hs_code": "0901",
                "partner_code": "1220",
                "partner_name": "Canada",
                "year": 2022,
                "month": 2,
                "value_usd": 50.0,
                "quantity_1": 0.5,
                "quantity_1_flag": "M",
            },
        ]
    )

    panel = pipe.build_yearly_panel(monthly, start_year=2022, end_year=2023)

    y2022 = panel[panel["year"] == 2022].iloc[0]
    y2023 = panel[panel["year"] == 2023].iloc[0]

    assert y2022["value_usd"] == 150.0
    assert y2022["months_present"] == 2
    assert y2022["has_full_year_data"] == 0

    assert y2023["is_imputed_zero_value"] == 1
    assert y2023["value_usd"] == 0.0
    assert y2023["months_present"] == 0
