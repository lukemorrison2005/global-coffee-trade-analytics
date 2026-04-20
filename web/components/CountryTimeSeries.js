'use client';

import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { formatUSD } from '@/lib/scales';

const TEAL = '#4FB3B8';
const AMBER = '#F26B1F';

export default function CountryTimeSeries({
  iso3,
  countryName,
  flow,
  yearlyRows,
}) {
  const data = useMemo(() => {
    if (!iso3 || !yearlyRows) return [];
    const byYear = new Map();
    for (const r of yearlyRows) {
      if (r.iso3 !== iso3 || r.flow !== flow) continue;
      byYear.set(r.year, Number(r.value_usd) || 0);
    }
    return Array.from(byYear.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, value]) => ({ year, value }));
  }, [iso3, flow, yearlyRows]);

  const flowLabel = flow === 'import' ? 'US imports from' : 'US exports to';
  const stroke = flow === 'import' ? TEAL : AMBER;

  return (
    <div className="card" style={{ minHeight: 260 }}>
      <div className="card-head">
        <div>
          <div className="card-title">
            {iso3
              ? `${flowLabel} ${countryName || iso3}`
              : 'Country detail'}
          </div>
          <div className="card-sub">
            {iso3
              ? 'Annual USD, 2010–2025'
              : 'Click a country on the map or a partner in the list to inspect'}
          </div>
        </div>
      </div>

      {!iso3 ? (
        <div
          style={{
            height: 180,
            display: 'grid',
            placeItems: 'center',
            color: 'var(--tf-fg-3)',
            fontSize: 13,
          }}
        >
          No country selected.
        </div>
      ) : (
        <div style={{ height: 200 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 8 }}>
              <CartesianGrid stroke="#26262E" strokeDasharray="3 3" />
              <XAxis
                dataKey="year"
                tick={{ fontSize: 11, fill: '#9A9AA3' }}
                tickLine={false}
                axisLine={{ stroke: '#34343E' }}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#9A9AA3' }}
                tickLine={false}
                axisLine={{ stroke: '#34343E' }}
                tickFormatter={(v) => formatUSD(v)}
                width={70}
              />
              <Tooltip
                formatter={(v) => [formatUSD(v), 'Value']}
                labelFormatter={(y) => `Year ${y}`}
                contentStyle={{
                  background: '#1C1C22',
                  border: '1px solid #26262E',
                  borderRadius: 6,
                  fontSize: 12,
                  color: '#EDEDF0',
                }}
                labelStyle={{ color: '#9A9AA3' }}
                itemStyle={{ color: '#EDEDF0' }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke={stroke}
                strokeWidth={2}
                dot={{ r: 2.5, fill: stroke, stroke: 'none' }}
                activeDot={{ r: 4, fill: stroke, stroke: '#EDEDF0', strokeWidth: 1 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
