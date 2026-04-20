#!/usr/bin/env python3
"""Build JSON artifacts for the web dashboard from processed CSV panels.

Outputs into web/public/data/:
  - trade_yearly.json       [{flow, year, iso3, value_usd, share_pct}]
  - trade_monthly.json      [{flow, year, month, iso3, value_usd}]
  - aggregates_yearly.json  [{flow, year, code, name, value_usd}]
  - country_meta.json       {iso3: {name, continent, census_code}}

Usage: python web/scripts/build_web_data.py
"""
from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
WEB_PUBLIC = Path(__file__).resolve().parents[1] / "public" / "data"

YEARLY_CSV = ROOT / "data" / "processed" / "us_coffee_trade_yearly_panel.csv"
MONTHLY_CSV = ROOT / "data" / "processed" / "us_coffee_trade_monthly_clean.csv"

# Census Bureau Schedule C numeric partner codes -> ISO-3166 alpha-3 + continent.
# Hand-curated. Continents follow UN M49 regional groupings, with Russia/Turkey/
# Cyprus grouped as Europe, and Armenia/Georgia/Kazakhstan as Asia.
CENSUS_TO_ISO = {
    # North America
    "1010": ("GRL", "Greenland", "Europe"),       # autonomous territory of Denmark
    "1220": ("CAN", "Canada", "Americas"),
    # Central America & Caribbean
    "2010": ("MEX", "Mexico", "Americas"),
    "2050": ("GTM", "Guatemala", "Americas"),
    "2080": ("BLZ", "Belize", "Americas"),
    "2110": ("SLV", "El Salvador", "Americas"),
    "2150": ("HND", "Honduras", "Americas"),
    "2190": ("NIC", "Nicaragua", "Americas"),
    "2230": ("CRI", "Costa Rica", "Americas"),
    "2250": ("PAN", "Panama", "Americas"),
    "2320": ("BMU", "Bermuda", "Americas"),
    "2360": ("BHS", "Bahamas", "Americas"),
    "2390": ("CUB", "Cuba", "Americas"),
    "2410": ("JAM", "Jamaica", "Americas"),
    "2430": ("TCA", "Turks and Caicos Islands", "Americas"),
    "2440": ("CYM", "Cayman Islands", "Americas"),
    "2450": ("HTI", "Haiti", "Americas"),
    "2470": ("DOM", "Dominican Republic", "Americas"),
    "2481": ("AIA", "Anguilla", "Americas"),
    "2482": ("VGB", "British Virgin Islands", "Americas"),
    "2483": ("KNA", "St Kitts and Nevis", "Americas"),
    "2484": ("ATG", "Antigua and Barbuda", "Americas"),
    "2485": ("MSR", "Montserrat", "Americas"),
    "2486": ("DMA", "Dominica", "Americas"),
    "2487": ("LCA", "St Lucia", "Americas"),
    "2488": ("VCT", "St Vincent and the Grenadines", "Americas"),
    "2489": ("GRD", "Grenada", "Americas"),
    "2720": ("BRB", "Barbados", "Americas"),
    "2740": ("TTO", "Trinidad and Tobago", "Americas"),
    "2771": ("ANT", "Netherlands Antilles (historical)", "Americas"),  # no ISO3166; kept as pseudo
    "2774": ("SXM", "Sint Maarten", "Americas"),
    "2777": ("CUW", "Curacao", "Americas"),
    "2779": ("ABW", "Aruba", "Americas"),
    "2831": ("GLP", "Guadeloupe", "Americas"),
    "2839": ("MTQ", "Martinique", "Americas"),
    # South America
    "3010": ("COL", "Colombia", "Americas"),
    "3070": ("VEN", "Venezuela", "Americas"),
    "3120": ("GUY", "Guyana", "Americas"),
    "3150": ("SUR", "Suriname", "Americas"),
    "3310": ("ECU", "Ecuador", "Americas"),
    "3330": ("PER", "Peru", "Americas"),
    "3350": ("BOL", "Bolivia", "Americas"),
    "3370": ("CHL", "Chile", "Americas"),
    "3510": ("BRA", "Brazil", "Americas"),
    "3530": ("PRY", "Paraguay", "Americas"),
    "3550": ("URY", "Uruguay", "Americas"),
    "3570": ("ARG", "Argentina", "Americas"),
    "3720": ("FLK", "Falkland Islands", "Americas"),
    # Europe
    "4000": ("ISL", "Iceland", "Europe"),
    "4010": ("SWE", "Sweden", "Europe"),
    "4039": ("NOR", "Norway", "Europe"),
    "4050": ("FIN", "Finland", "Europe"),
    "4091": ("FRO", "Faroe Islands", "Europe"),
    "4099": ("DNK", "Denmark", "Europe"),
    "4120": ("GBR", "United Kingdom", "Europe"),
    "4190": ("IRL", "Ireland", "Europe"),
    "4210": ("NLD", "Netherlands", "Europe"),
    "4231": ("BEL", "Belgium", "Europe"),
    "4239": ("LUX", "Luxembourg", "Europe"),
    "4271": ("AND", "Andorra", "Europe"),
    "4272": ("MCO", "Monaco", "Europe"),
    "4279": ("FRA", "France", "Europe"),
    "4280": ("DEU", "Germany", "Europe"),
    "4330": ("AUT", "Austria", "Europe"),
    "4351": ("CZE", "Czech Republic", "Europe"),
    "4359": ("SVK", "Slovakia", "Europe"),
    "4370": ("HUN", "Hungary", "Europe"),
    "4411": ("LIE", "Liechtenstein", "Europe"),
    "4419": ("CHE", "Switzerland", "Europe"),
    "4470": ("EST", "Estonia", "Europe"),
    "4490": ("LVA", "Latvia", "Europe"),
    "4510": ("LTU", "Lithuania", "Europe"),
    "4550": ("POL", "Poland", "Europe"),
    "4621": ("RUS", "Russia", "Europe"),
    "4622": ("BLR", "Belarus", "Europe"),
    "4623": ("UKR", "Ukraine", "Europe"),
    "4631": ("ARM", "Armenia", "Asia"),
    "4633": ("GEO", "Georgia", "Asia"),
    "4634": ("KAZ", "Kazakhstan", "Asia"),
    "4641": ("MDA", "Moldova", "Europe"),
    "4700": ("ESP", "Spain", "Europe"),
    "4710": ("PRT", "Portugal", "Europe"),
    "4720": ("GIB", "Gibraltar", "Europe"),
    "4730": ("MLT", "Malta", "Europe"),
    "4751": ("SMR", "San Marino", "Europe"),
    "4759": ("ITA", "Italy", "Europe"),
    "4791": ("HRV", "Croatia", "Europe"),
    "4792": ("SVN", "Slovenia", "Europe"),
    "4793": ("BIH", "Bosnia and Herzegovina", "Europe"),
    "4794": ("MKD", "North Macedonia", "Europe"),
    "4801": ("SRB", "Serbia", "Europe"),
    "4803": ("XKX", "Kosovo", "Europe"),                 # user-assigned code
    "4804": ("MNE", "Montenegro", "Europe"),
    "4810": ("ALB", "Albania", "Europe"),
    "4840": ("GRC", "Greece", "Europe"),
    "4850": ("ROU", "Romania", "Europe"),
    "4870": ("BGR", "Bulgaria", "Europe"),
    "4890": ("TUR", "Turkey", "Europe"),
    "4910": ("CYP", "Cyprus", "Europe"),
    # Middle East & Asia
    "5020": ("SYR", "Syria", "Asia"),
    "5040": ("LBN", "Lebanon", "Asia"),
    "5050": ("IRQ", "Iraq", "Asia"),
    "5081": ("ISR", "Israel", "Asia"),
    "5083": ("PSE", "West Bank / Palestine", "Asia"),
    "5110": ("JOR", "Jordan", "Asia"),
    "5130": ("KWT", "Kuwait", "Asia"),
    "5170": ("SAU", "Saudi Arabia", "Asia"),
    "5180": ("QAT", "Qatar", "Asia"),
    "5200": ("ARE", "United Arab Emirates", "Asia"),
    "5210": ("YEM", "Yemen", "Asia"),
    "5230": ("OMN", "Oman", "Asia"),
    "5250": ("BHR", "Bahrain", "Asia"),
    "5310": ("AFG", "Afghanistan", "Asia"),
    "5330": ("IND", "India", "Asia"),
    "5350": ("PAK", "Pakistan", "Asia"),
    "5360": ("NPL", "Nepal", "Asia"),
    "5380": ("BGD", "Bangladesh", "Asia"),
    "5420": ("LKA", "Sri Lanka", "Asia"),
    "5460": ("MMR", "Myanmar (Burma)", "Asia"),
    "5490": ("THA", "Thailand", "Asia"),
    "5520": ("VNM", "Vietnam", "Asia"),
    "5530": ("LAO", "Laos", "Asia"),
    "5550": ("KHM", "Cambodia", "Asia"),
    "5570": ("MYS", "Malaysia", "Asia"),
    "5590": ("SGP", "Singapore", "Asia"),
    "5600": ("IDN", "Indonesia", "Asia"),
    "5601": ("TLS", "Timor-Leste", "Asia"),
    "5610": ("BRN", "Brunei", "Asia"),
    "5650": ("PHL", "Philippines", "Asia"),
    "5660": ("MAC", "Macau", "Asia"),
    "5683": ("MDV", "Maldives", "Asia"),
    "5700": ("CHN", "China", "Asia"),
    "5740": ("MNG", "Mongolia", "Asia"),
    "5800": ("KOR", "South Korea", "Asia"),
    "5820": ("HKG", "Hong Kong", "Asia"),
    "5830": ("TWN", "Taiwan", "Asia"),
    "5880": ("JPN", "Japan", "Asia"),
    # Oceania
    "6021": ("AUS", "Australia", "Oceania"),
    "6023": ("CCK", "Cocos (Keeling) Islands", "Oceania"),
    "6024": ("CXR", "Christmas Island", "Oceania"),
    "6029": ("HMD", "Heard and McDonald Islands", "Oceania"),
    "6040": ("PNG", "Papua New Guinea", "Oceania"),
    "6141": ("NZL", "New Zealand", "Oceania"),
    "6150": ("WSM", "Samoa", "Oceania"),
    "6223": ("SLB", "Solomon Islands", "Oceania"),
    "6224": ("VUT", "Vanuatu", "Oceania"),
    "6225": ("PCN", "Pitcairn Islands", "Oceania"),
    "6412": ("NCL", "New Caledonia", "Oceania"),
    "6414": ("PYF", "French Polynesia", "Oceania"),
    "6810": ("MHL", "Marshall Islands", "Oceania"),
    "6820": ("FSM", "Micronesia", "Oceania"),
    "6830": ("PLW", "Palau", "Oceania"),
    "6863": ("FJI", "Fiji", "Oceania"),
    "6864": ("TON", "Tonga", "Oceania"),
    # Africa
    "7140": ("MAR", "Morocco", "Africa"),
    "7210": ("DZA", "Algeria", "Africa"),
    "7250": ("LBY", "Libya", "Africa"),
    "7290": ("EGY", "Egypt", "Africa"),
    "7321": ("SDN", "Sudan", "Africa"),
    "7370": ("ESH", "Western Sahara", "Africa"),
    "7380": ("GNQ", "Equatorial Guinea", "Africa"),
    "7420": ("CMR", "Cameroon", "Africa"),
    "7440": ("SEN", "Senegal", "Africa"),
    "7460": ("GIN", "Guinea", "Africa"),
    "7470": ("SLE", "Sierra Leone", "Africa"),
    "7480": ("CIV", "Cote d'Ivoire", "Africa"),
    "7490": ("GHA", "Ghana", "Africa"),
    "7500": ("GMB", "Gambia", "Africa"),
    "7520": ("TGO", "Togo", "Africa"),
    "7530": ("NGA", "Nigeria", "Africa"),
    "7540": ("CAF", "Central African Republic", "Africa"),
    "7550": ("GAB", "Gabon", "Africa"),
    "7580": ("SHN", "St Helena", "Africa"),
    "7600": ("BFA", "Burkina Faso", "Africa"),
    "7620": ("AGO", "Angola", "Africa"),
    "7630": ("COG", "Republic of Congo", "Africa"),
    "7642": ("GNB", "Guinea-Bissau", "Africa"),
    "7643": ("CPV", "Cabo Verde", "Africa"),
    "7650": ("LBR", "Liberia", "Africa"),
    "7660": ("COD", "Democratic Republic of the Congo", "Africa"),
    "7670": ("BDI", "Burundi", "Africa"),
    "7690": ("RWA", "Rwanda", "Africa"),
    "7700": ("SOM", "Somalia", "Africa"),
    "7749": ("ETH", "Ethiopia", "Africa"),
    "7770": ("DJI", "Djibouti", "Africa"),
    "7780": ("UGA", "Uganda", "Africa"),
    "7790": ("KEN", "Kenya", "Africa"),
    "7800": ("SYC", "Seychelles", "Africa"),
    "7810": ("IOT", "British Indian Ocean Territories", "Africa"),
    "7830": ("TZA", "Tanzania", "Africa"),
    "7870": ("MOZ", "Mozambique", "Africa"),
    "7880": ("MDG", "Madagascar", "Africa"),
    "7881": ("MYT", "Mayotte", "Africa"),
    "7890": ("COM", "Comoros", "Africa"),
    "7904": ("REU", "Reunion", "Africa"),
    "7910": ("ZAF", "South Africa", "Africa"),
    "7920": ("NAM", "Namibia", "Africa"),
    "7940": ("ZMB", "Zambia", "Africa"),
    "7960": ("ZWE", "Zimbabwe", "Africa"),
    "7970": ("MWI", "Malawi", "Africa"),
}

AGGREGATE_CODES = {
    "0001": "OPEC",
    "0003": "European Union",
    "0014": "Pacific Rim countries",
    "0017": "CAFTA-DR",
    "0020": "USMCA (NAFTA)",
    "0021": "Twenty Latin American Republics",
    "0022": "OECD",
    "0023": "NATO",
    "0024": "LAFTA",
    "0025": "Euro Area",
    "0026": "APEC",
    "0027": "ASEAN",
    "0028": "CACM",
}


def normalize_code(code) -> str:
    """Census codes appear as strings with leading zeros; normalize to 4-digit string."""
    s = str(code).strip()
    # Pandas may read "0001" as int 1; pad back to 4 digits.
    if s.isdigit():
        return s.zfill(4)
    return s


def is_aggregate_row(code: str) -> bool:
    return code in AGGREGATE_CODES or code.endswith("XXX")


def main() -> None:
    WEB_PUBLIC.mkdir(parents=True, exist_ok=True)

    yearly = pd.read_csv(YEARLY_CSV, dtype={"partner_code": str, "hs_code": str})
    monthly = pd.read_csv(MONTHLY_CSV, dtype={"partner_code": str, "hs_code": str})

    yearly["partner_code"] = yearly["partner_code"].map(normalize_code)
    monthly["partner_code"] = monthly["partner_code"].map(normalize_code)

    # Split aggregates out.
    yearly_agg = yearly[yearly["partner_code"].isin(AGGREGATE_CODES.keys())].copy()
    yearly_country = yearly[~yearly["partner_code"].map(is_aggregate_row)].copy()
    monthly_country = monthly[~monthly["partner_code"].map(is_aggregate_row)].copy()

    # Join ISO3.
    iso_df = pd.DataFrame(
        [
            {"partner_code": code, "iso3": iso, "country_name": name, "continent": cont}
            for code, (iso, name, cont) in CENSUS_TO_ISO.items()
        ]
    )

    unmatched = set(yearly_country["partner_code"]) - set(iso_df["partner_code"])
    if unmatched:
        # Check if any unmatched codes have significant trade volume.
        big = yearly_country[
            yearly_country["partner_code"].isin(unmatched)
            & (yearly_country["value_usd"] > 1_000_000)
        ]
        if not big.empty:
            print("ERROR: unmatched Census codes with >$1M trade — fix CENSUS_TO_ISO:")
            print(big[["partner_code", "partner_name", "year", "value_usd"]].to_string())
            raise SystemExit(1)
        print(f"WARN: dropping {len(unmatched)} unmatched low-volume codes: {unmatched}")

    yearly_country = yearly_country.merge(iso_df, on="partner_code", how="inner")
    monthly_country = monthly_country.merge(iso_df, on="partner_code", how="inner")

    # Compute share of total per (flow, year).
    totals = (
        yearly_country.groupby(["flow", "year"])["value_usd"].sum().rename("year_total")
    )
    yearly_country = yearly_country.join(totals, on=["flow", "year"])
    yearly_country["share_pct"] = (
        yearly_country["value_usd"] / yearly_country["year_total"] * 100.0
    ).where(yearly_country["year_total"] > 0, 0.0)

    # Emit yearly.
    yearly_out = yearly_country[
        ["flow", "year", "iso3", "value_usd", "share_pct", "has_full_year_data"]
    ].copy()
    yearly_out["year"] = yearly_out["year"].astype(int)
    yearly_out["value_usd"] = yearly_out["value_usd"].round(0).astype("Int64")
    yearly_out["share_pct"] = yearly_out["share_pct"].round(4)
    yearly_out["has_full_year_data"] = yearly_out["has_full_year_data"].astype(int)
    yearly_records = yearly_out.to_dict(orient="records")

    # Emit monthly (slim).
    monthly_out = monthly_country[
        ["flow", "year", "month", "iso3", "value_usd"]
    ].copy()
    monthly_out["year"] = monthly_out["year"].astype(int)
    monthly_out["month"] = monthly_out["month"].astype(int)
    monthly_out["value_usd"] = monthly_out["value_usd"].round(0).astype("Int64")
    monthly_records = monthly_out.to_dict(orient="records")

    # Emit aggregates.
    yearly_agg_out = yearly_agg[["flow", "year", "partner_code", "value_usd"]].copy()
    yearly_agg_out["year"] = yearly_agg_out["year"].astype(int)
    yearly_agg_out["value_usd"] = yearly_agg_out["value_usd"].round(0).astype("Int64")
    yearly_agg_out["name"] = yearly_agg_out["partner_code"].map(AGGREGATE_CODES)
    yearly_agg_out = yearly_agg_out.rename(columns={"partner_code": "code"})
    agg_records = yearly_agg_out[["flow", "year", "code", "name", "value_usd"]].to_dict(
        orient="records"
    )

    # Emit country meta (iso3 -> {name, continent, census_code}).
    meta = {}
    for code, (iso, name, cont) in CENSUS_TO_ISO.items():
        meta[iso] = {"name": name, "continent": cont, "census_code": code}

    def _write(path: Path, obj) -> None:
        with path.open("w") as fh:
            json.dump(obj, fh, separators=(",", ":"), default=str)
        print(f"  wrote {path.relative_to(WEB_PUBLIC.parent.parent)} "
              f"({path.stat().st_size/1024:.1f} KB)")

    print(f"Writing outputs to {WEB_PUBLIC}")
    _write(WEB_PUBLIC / "trade_yearly.json", yearly_records)
    _write(WEB_PUBLIC / "trade_monthly.json", monthly_records)
    _write(WEB_PUBLIC / "aggregates_yearly.json", agg_records)
    _write(WEB_PUBLIC / "country_meta.json", meta)

    # Summary stats.
    years = sorted(yearly_out["year"].unique().tolist())
    countries = yearly_out["iso3"].nunique()
    print(
        f"\nSummary: {countries} countries, years {years[0]}-{years[-1]}, "
        f"{len(yearly_records):,} yearly rows, {len(monthly_records):,} monthly rows, "
        f"{len(agg_records):,} aggregate rows."
    )


if __name__ == "__main__":
    main()
