'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import CountryTimeSeries from '@/components/CountryTimeSeries';
import KpiStrip from '@/components/KpiStrip';
import PartnerBreakdown from '@/components/PartnerBreakdown';
import RegionalAggregatesPanel from '@/components/RegionalAggregatesPanel';
import Sidebar from '@/components/Sidebar';
import Topbar from '@/components/Topbar';
import WorldMap from '@/components/WorldMap';
import YearSlider from '@/components/YearSlider';
import {
  loadAggregates,
  loadCountryMeta,
  loadYearly,
} from '@/lib/data';

const MIN_YEAR = 2010;
const MAX_YEAR = 2025;

function deltaText(cur, prev) {
  if (!prev || !Number.isFinite(prev) || prev === 0) return { text: '—', dir: 'flat' };
  const r = (cur - prev) / prev;
  const sign = r > 0 ? '+' : r < 0 ? '−' : '';
  const dir = r > 0.0005 ? 'pos' : r < -0.0005 ? 'neg' : 'flat';
  return { text: `${sign}${Math.abs(r * 100).toFixed(2)}% vs prior yr`, dir };
}

export default function Dashboard() {
  const [yearlyRows, setYearlyRows] = useState(null);
  const [aggregates, setAggregates] = useState(null);
  const [countryMeta, setCountryMeta] = useState(null);
  const [loadErr, setLoadErr] = useState(null);

  const [activeNav, setActiveNav] = useState('flows');
  const [flow, setFlow] = useState('import');
  const [year, setYear] = useState(2023);
  const [metric, setMetric] = useState('abs');
  const [continent, setContinent] = useState('All');
  const [selectedIso3, setSelectedIso3] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    Promise.all([loadYearly(), loadAggregates(), loadCountryMeta()])
      .then(([y, a, m]) => {
        setYearlyRows(y);
        setAggregates(a);
        setCountryMeta(m);
      })
      .catch((err) => setLoadErr(err.message));
  }, []);

  // Values keyed by iso3 for the current flow+year+continent+metric view.
  const valuesByIso = useMemo(() => {
    const map = new Map();
    if (!yearlyRows) return map;
    for (const r of yearlyRows) {
      if (r.flow !== flow || r.year !== year) continue;
      if (
        continent !== 'All' &&
        countryMeta &&
        countryMeta[r.iso3]?.continent !== continent
      ) {
        continue;
      }
      const v =
        metric === 'share'
          ? Number(r.share_pct) || 0
          : Number(r.value_usd) || 0;
      map.set(r.iso3, v);
    }
    return map;
  }, [yearlyRows, flow, year, metric, continent, countryMeta]);

  const partnerRows = useMemo(() => {
    return Array.from(valuesByIso.entries())
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([iso3, value]) => ({ iso3, value }));
  }, [valuesByIso]);

  const totalUSD = useMemo(() => {
    if (!yearlyRows) return 0;
    let t = 0;
    for (const r of yearlyRows) {
      if (r.flow !== flow || r.year !== year) continue;
      if (
        continent !== 'All' &&
        countryMeta &&
        countryMeta[r.iso3]?.continent !== continent
      )
        continue;
      t += Number(r.value_usd) || 0;
    }
    return t;
  }, [yearlyRows, flow, year, continent, countryMeta]);

  const prevYearTotalUSD = useMemo(() => {
    if (!yearlyRows || year <= MIN_YEAR) return 0;
    let t = 0;
    const prev = year - 1;
    for (const r of yearlyRows) {
      if (r.flow !== flow || r.year !== prev) continue;
      if (
        continent !== 'All' &&
        countryMeta &&
        countryMeta[r.iso3]?.continent !== continent
      )
        continue;
      t += Number(r.value_usd) || 0;
    }
    return t;
  }, [yearlyRows, flow, year, continent, countryMeta]);

  const totalDelta = deltaText(totalUSD, prevYearTotalUSD);

  const selectedName =
    selectedIso3 && countryMeta ? countryMeta[selectedIso3]?.name : null;

  const handleSelect = useCallback((iso3) => {
    setSelectedIso3((prev) => (prev === iso3 ? null : iso3));
  }, []);

  if (loadErr) {
    return (
      <div className="app">
        <Sidebar active={activeNav} onNav={setActiveNav} />
        <div className="main">
          <div
            style={{
              padding: 40,
              textAlign: 'center',
              color: 'var(--tf-fg-1)',
            }}
          >
            <h2 style={{ color: 'var(--tf-danger)' }}>Failed to load data</h2>
            <p style={{ marginTop: 8, color: 'var(--tf-fg-2)' }}>{loadErr}</p>
            <p style={{ marginTop: 16, fontSize: 12, color: 'var(--tf-fg-3)' }}>
              Did you run <code>python web/scripts/build_web_data.py</code>?
            </p>
          </div>
        </div>
      </div>
    );
  }

  const loading = !yearlyRows || !countryMeta;

  return (
    <div className="app">
      <Sidebar active={activeNav} onNav={setActiveNav} />

      <div className="main">
        <Topbar
          flow={flow}
          onFlowChange={setFlow}
          metric={metric}
          onMetricChange={setMetric}
          continent={continent}
          onContinentChange={setContinent}
        />

        <div className="content">
          {loading ? (
            <div
              style={{
                padding: 40,
                color: 'var(--tf-fg-3)',
                textAlign: 'center',
              }}
            >
              Loading data…
            </div>
          ) : (
            <>
              <KpiStrip
                yearlyRows={yearlyRows}
                flow={flow}
                year={year}
                prevYear={Math.max(MIN_YEAR, year - 1)}
              />

              <div className="main-grid">
                <WorldMap
                  valuesByIso={valuesByIso}
                  flow={flow}
                  metric={metric}
                  continent={continent}
                  countryMeta={countryMeta}
                  selectedIso3={selectedIso3}
                  onSelect={handleSelect}
                />
                <PartnerBreakdown
                  rows={partnerRows}
                  totalForView={totalUSD}
                  totalDelta={totalDelta}
                  countryMeta={countryMeta}
                  flow={flow}
                  metric={metric}
                  year={year}
                  selectedIso3={selectedIso3}
                  onSelect={handleSelect}
                />
              </div>

              <YearSlider
                year={year}
                minYear={MIN_YEAR}
                maxYear={MAX_YEAR}
                isPlaying={isPlaying}
                onYearChange={(updater) =>
                  setYear((prev) =>
                    typeof updater === 'function' ? updater(prev) : updater
                  )
                }
                onTogglePlay={() => setIsPlaying((p) => !p)}
              />

              <div className="bottom-grid">
                <CountryTimeSeries
                  iso3={selectedIso3}
                  countryName={selectedName}
                  flow={flow}
                  yearlyRows={yearlyRows}
                />
                <RegionalAggregatesPanel
                  aggregates={aggregates}
                  flow={flow}
                  year={year}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
