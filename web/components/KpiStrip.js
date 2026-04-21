'use client';

import { useMemo } from 'react';

import Icon from './Icon';
import { formatUSD } from '@/lib/scales';

function KpiCard({ label, value, unit, delta, dir, base }) {
  const deltaClass =
    dir === 'pos' ? 'delta-pos' : dir === 'neg' ? 'delta-neg' : 'delta-flat';
  return (
    <div className="kpi">
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        <span style={{ color: 'var(--tf-fg-3)' }}>
          <Icon name="more-horizontal" size={16} />
        </span>
      </div>
      <div className="kpi-metric">
        {value}
        {unit ? <span className="unit">{unit}</span> : null}
      </div>
      <div className="kpi-sub">
        <span className={deltaClass}>{delta}</span>
        <span>{base}</span>
      </div>
    </div>
  );
}

// Format "+4.72%" / "−4.31%" / "0" from a raw ratio.
function pctDelta(cur, prev) {
  if (!prev || !Number.isFinite(prev)) return { text: '—', dir: 'flat' };
  if (!cur && !prev) return { text: '0', dir: 'flat' };
  const r = (cur - prev) / prev;
  const sign = r > 0 ? '+' : r < 0 ? '−' : '';
  const dir = r > 0.0005 ? 'pos' : r < -0.0005 ? 'neg' : 'flat';
  return { text: `${sign}${Math.abs(r * 100).toFixed(2)}%`, dir };
}

export default function KpiStrip({ yearlyRows, flow, year, prevYear }) {
  const kpis = useMemo(() => {
    if (!yearlyRows) return [];
    let curTotal = 0;
    let prevTotal = 0;
    let curPartners = 0;
    let prevPartners = 0;
    let curMax = { iso3: null, value: 0 };
    for (const r of yearlyRows) {
      if (r.flow !== flow) continue;
      const v = Number(r.value_usd) || 0;
      if (r.year === year) {
        curTotal += v;
        if (v > 0) curPartners += 1;
        if (v > curMax.value) curMax = { iso3: r.iso3, value: v };
      } else if (r.year === prevYear) {
        prevTotal += v;
        if (v > 0) prevPartners += 1;
      }
    }
    const totalD = pctDelta(curTotal, prevTotal);
    const maxShare = curTotal > 0 ? (curMax.value / curTotal) * 100 : 0;
    const partnerDelta = curPartners - prevPartners;

    const isImport = flow === 'import';
    const baseLabel = `vs ${prevYear}`;
    return [
      {
        label: isImport ? 'Total Import Value' : 'Total Export Value',
        value: formatUSD(curTotal),
        delta: totalD.text,
        dir: totalD.dir,
        base: baseLabel,
      },
      {
        label: isImport ? 'Source Countries' : 'Destination Countries',
        value: String(curPartners),
        delta:
          partnerDelta > 0
            ? `+${partnerDelta}`
            : partnerDelta < 0
            ? `−${Math.abs(partnerDelta)}`
            : '0',
        dir: partnerDelta > 0 ? 'pos' : partnerDelta < 0 ? 'neg' : 'flat',
        base: baseLabel,
      },
      {
        label: 'Top Partner Share',
        value: `${maxShare.toFixed(1)}`,
        unit: '%',
        delta: curMax.iso3 || '—',
        dir: 'flat',
        base: '',
      },
      {
        label: 'Years of Data',
        value: '2010–2025',
        delta: year === 2025 ? 'YTD partial' : 'Full year',
        dir: year === 2025 ? 'neg' : 'pos',
        base: '',
      },
    ];
  }, [yearlyRows, flow, year, prevYear]);

  return (
    <div className="kpi-strip">
      {kpis.map((k, i) => (
        <KpiCard key={i} {...k} />
      ))}
    </div>
  );
}
