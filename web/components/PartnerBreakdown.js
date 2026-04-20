'use client';

import { useMemo } from 'react';

import { COUNTRY_GEO, flagUrl } from '@/lib/geo';
import { formatMetric, formatPct, formatUSD } from '@/lib/scales';

export default function PartnerBreakdown({
  rows,
  totalForView,
  totalDelta,
  countryMeta,
  flow,
  metric,
  year,
  selectedIso3,
  onSelect,
}) {
  const { topRows, maxVal } = useMemo(() => {
    const sorted = rows.slice(0, 8);
    const m = sorted.length ? sorted[0].value : 0;
    return { topRows: sorted, maxVal: m };
  }, [rows]);

  const flowLabel = flow === 'import' ? 'Origin countries' : 'Destinations';
  const barColor = flow === 'import' ? 'var(--tf-data-1)' : 'var(--tf-accent)';

  // Compute share for top rows even when metric is 'abs'
  const totalForShare = rows.reduce((sum, r) => sum + r.value, 0);

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <div className="card-title">Top Partners</div>
          <div className="card-sub">
            {flowLabel} · {year}
          </div>
        </div>
      </div>

      <div className="side-metric">
        <span className="v">
          {metric === 'share' ? '100%' : formatUSD(totalForView)}
        </span>
        <span className="l">
          {flow === 'import' ? 'Total Import Value' : 'Total Export Value'}
          {totalDelta && (
            <>
              {' · '}
              <span
                className={
                  totalDelta.dir === 'pos'
                    ? 'delta-pos'
                    : totalDelta.dir === 'neg'
                    ? 'delta-neg'
                    : 'delta-flat'
                }
              >
                {totalDelta.text}
              </span>
            </>
          )}
        </span>
      </div>

      {topRows.length === 0 ? (
        <div style={{ color: 'var(--tf-fg-3)', fontSize: 12 }}>No partners with data.</div>
      ) : (
        topRows.map((r, idx) => {
          const meta = countryMeta?.[r.iso3];
          const name = meta?.name || r.iso3;
          const iso2 = COUNTRY_GEO[r.iso3]?.iso2;
          const barW = maxVal ? Math.round((r.value / maxVal) * 100) : 0;
          const sharePct = totalForShare > 0 ? (r.value / totalForShare) * 100 : 0;
          const active = r.iso3 === selectedIso3;
          return (
            <button
              key={r.iso3}
              type="button"
              className={'partner-row' + (active ? ' active' : '')}
              onClick={() => onSelect?.(r.iso3)}
            >
              <span
                className="flag-circle"
                style={
                  iso2
                    ? { backgroundImage: `url(${flagUrl(iso2)})` }
                    : undefined
                }
                aria-hidden="true"
              />
              <div style={{ minWidth: 0 }}>
                <div
                  className="partner-name"
                  style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}
                >
                  <span className="partner-rank">{idx + 1}</span>
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {name}
                  </span>
                </div>
                <div className="bar-wrap">
                  <div
                    className="bar"
                    style={{ width: barW + '%', background: barColor }}
                  />
                </div>
              </div>
              <span className="partner-pct">
                {metric === 'share' ? formatPct(r.value) : formatPct(sharePct)}
              </span>
            </button>
          );
        })
      )}
    </div>
  );
}
