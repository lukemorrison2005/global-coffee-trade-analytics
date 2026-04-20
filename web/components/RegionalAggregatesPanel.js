'use client';

import { useMemo } from 'react';

import { formatUSD } from '@/lib/scales';

export default function RegionalAggregatesPanel({ aggregates, flow, year }) {
  const rows = useMemo(() => {
    if (!aggregates) return [];
    return aggregates
      .filter((r) => r.flow === flow && r.year === year)
      .sort((a, b) => Number(b.value_usd) - Number(a.value_usd));
  }, [aggregates, flow, year]);

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <div className="card-title">Regional aggregates</div>
          <div className="card-sub">Trade blocs · {year}</div>
        </div>
      </div>
      {rows.length === 0 ? (
        <div style={{ color: 'var(--tf-fg-3)', fontSize: 12 }}>No data</div>
      ) : (
        rows.map((r) => (
          <div className="agg-row" key={r.code}>
            <span className="name">{r.name}</span>
            <span className="val">{formatUSD(Number(r.value_usd))}</span>
          </div>
        ))
      )}
      <p
        style={{
          marginTop: 10,
          fontSize: 10,
          color: 'var(--tf-fg-3)',
          lineHeight: 1.4,
        }}
      >
        U.S. Census Bureau groupings; may double-count countries also listed above.
      </p>
    </div>
  );
}
