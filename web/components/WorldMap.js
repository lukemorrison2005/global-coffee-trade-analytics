'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { geoEquirectangular, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';

import { numericToIso3 } from '@/lib/iso';
import {
  COUNTRY_GEO,
  MAP_H,
  MAP_W,
  US_HUB,
  arcPath,
  flagUrl,
  projectLonLat,
  volumeColor,
} from '@/lib/geo';
import { formatMetric } from '@/lib/scales';

const WORLD_JSON = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json';

// Render window — crop north/south so Antarctica + polar whitespace don't dominate.
const VIEW_Y = 30;
const VIEW_H = 380;

export default function WorldMap({
  valuesByIso,
  flow,
  metric,
  continent,
  countryMeta,
  selectedIso3,
  onSelect,
}) {
  const [landPaths, setLandPaths] = useState(null);
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);

  // Load topojson once, build equirectangular projection paths at MAP_W × MAP_H.
  useEffect(() => {
    let cancelled = false;
    fetch(WORLD_JSON)
      .then((r) => r.json())
      .then((topo) => {
        if (cancelled) return;
        const fc = feature(topo, topo.objects.countries);
        const projection = geoEquirectangular()
          .scale(MAP_W / (2 * Math.PI))
          .translate([MAP_W / 2, MAP_H / 2]);
        const path = geoPath(projection);
        const out = [];
        for (const f of fc.features) {
          const d = path(f);
          if (!d) continue;
          const iso3 = numericToIso3(f.id);
          out.push({ d, iso3, name: f.properties?.name || iso3 });
        }
        setLandPaths(out);
      })
      .catch((err) => {
        console.warn('world-atlas fetch failed', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Partners with a known centroid and a positive value for the current view.
  const partners = useMemo(() => {
    const list = [];
    for (const [iso3, value] of valuesByIso.entries()) {
      if (!value || value <= 0) continue;
      const geo = COUNTRY_GEO[iso3];
      if (!geo) continue;
      list.push({
        iso3,
        value,
        lon: geo.lon,
        lat: geo.lat,
        iso2: geo.iso2,
      });
    }
    list.sort((a, b) => b.value - a.value);
    return list;
  }, [valuesByIso]);

  const maxVal = partners.length ? partners[0].value : 0;
  const hub = projectLonLat(US_HUB.lon, US_HUB.lat);

  const handleEnter = (info, e) => {
    setHover({ ...info, x: e.clientX, y: e.clientY });
  };
  const handleMove = (e) => {
    setHover((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : prev));
  };
  const handleLeave = () => setHover(null);

  const continentByIso = useMemo(() => {
    const m = new Map();
    if (countryMeta) {
      for (const [iso3, info] of Object.entries(countryMeta)) {
        m.set(iso3, info.continent);
      }
    }
    return m;
  }, [countryMeta]);

  return (
    <div className="card map-card">
      <div className="card-head">
        <div>
          <div className="card-title">Global Flow by Partner</div>
          <div className="card-sub">
            {flow === 'import' ? 'Import' : 'Export'} value with US · annual, HS-0901
          </div>
        </div>
        <div className="card-actions map-legend">
          <span className="legend-label">Low</span>
          <span className="legend-gradient" />
          <span className="legend-label">High</span>
        </div>
      </div>

      <div style={{ position: 'relative', width: '100%', height: 420 }}>
        <svg
          ref={svgRef}
          className="world"
          viewBox={`0 ${VIEW_Y} ${MAP_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid meet"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g className="land">
            {landPaths &&
              landPaths.map((p, i) => {
                const inFilter =
                  continent === 'All' ||
                  !p.iso3 ||
                  continentByIso.get(p.iso3) === continent;
                const isSelected = p.iso3 && p.iso3 === selectedIso3;
                const cls = isSelected
                  ? 'selected'
                  : inFilter
                  ? ''
                  : 'outside';
                return (
                  <path
                    key={i}
                    d={p.d}
                    className={cls}
                    onClick={() =>
                      p.iso3 && p.iso3 !== 'USA' && inFilter && onSelect?.(p.iso3)
                    }
                    style={{
                      cursor:
                        p.iso3 && p.iso3 !== 'USA' && inFilter
                          ? 'pointer'
                          : 'default',
                    }}
                  />
                );
              })}
          </g>

          {/* Dashed trade arcs */}
          <g className="flows" fill="none" strokeLinecap="round">
            {partners.map((p) => {
              const t = maxVal > 0 ? p.value / maxVal : 0;
              const end = projectLonLat(p.lon, p.lat);
              const color = volumeColor(t);
              const w = 0.9 + t * 1.8;
              const opacity = 0.45 + t * 0.45;
              return (
                <path
                  key={'arc-' + p.iso3}
                  d={arcPath(hub.x, hub.y, end.x, end.y)}
                  stroke={color}
                  strokeWidth={w}
                  strokeDasharray="3 4"
                  opacity={opacity}
                />
              );
            })}
          </g>

          {/* US hub */}
          <g className="hub">
            <circle cx={hub.x} cy={hub.y} r="5" fill="#F26B1F" />
            <circle cx={hub.x} cy={hub.y} r="9" fill="none" stroke="#F26B1F" strokeWidth="1" opacity="0.35" />
            <circle cx={hub.x} cy={hub.y} r="14" fill="none" stroke="#F26B1F" strokeWidth="0.7" opacity="0.18" />
          </g>

          {/* Partner dots */}
          <g className="nodes">
            {partners.map((p) => {
              const t = maxVal > 0 ? p.value / maxVal : 0;
              const { x, y } = projectLonLat(p.lon, p.lat);
              const color = volumeColor(t);
              const r = 2.4 + t * 3;
              const isSel = p.iso3 === selectedIso3;
              const meta = countryMeta?.[p.iso3];
              const name = meta?.name || p.iso3;
              return (
                <g
                  key={'dot-' + p.iso3}
                  style={{ cursor: 'pointer' }}
                  onClick={() => onSelect?.(p.iso3)}
                  onMouseEnter={(e) =>
                    handleEnter({ iso3: p.iso3, name, value: p.value }, e)
                  }
                  onMouseMove={handleMove}
                  onMouseLeave={handleLeave}
                >
                  <circle cx={x} cy={y} r={r + 3} fill={color} opacity="0.18" />
                  <circle
                    cx={x}
                    cy={y}
                    r={r}
                    fill={color}
                    stroke={isSel ? '#EDEDF0' : 'none'}
                    strokeWidth={isSel ? 1.2 : 0}
                  />
                </g>
              );
            })}
          </g>

          {/* Top-partner labels (only the largest to avoid clutter) */}
          <g className="labels">
            {partners.map((p) => {
              const t = maxVal > 0 ? p.value / maxVal : 0;
              if (t < 0.18) return null;
              const { x, y } = projectLonLat(p.lon, p.lat);
              const meta = countryMeta?.[p.iso3];
              const name = meta?.name || p.iso3;
              return (
                <text
                  key={'lbl-' + p.iso3}
                  x={x + 8}
                  y={y - 6}
                  fill="#EDEDF0"
                  fontSize="9"
                  fontWeight="500"
                  style={{
                    paintOrder: 'stroke',
                    stroke: '#0B0B0D',
                    strokeWidth: '2.5px',
                  }}
                >
                  {name}
                </text>
              );
            })}
          </g>
        </svg>

        {hover && (
          <div
            className="map-tooltip"
            style={{ left: hover.x + 12, top: hover.y + 12 }}
          >
            <div style={{ fontWeight: 600 }}>{hover.name}</div>
            <div className="v">
              {hover.value != null ? formatMetric(hover.value, metric) : 'No data'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
