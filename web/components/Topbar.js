'use client';

import Icon from './Icon';

export default function Topbar({
  flow,
  onFlowChange,
  metric,
  onMetricChange,
  continent,
  onContinentChange,
}) {
  return (
    <header className="topbar">
      <div className="title-block">
        <h1>Flows</h1>
        <div className="sub">US ↔ World · HS-0901 · Census pipeline</div>
      </div>

      <div className="topbar-search">
        <Icon name="search" size={16} className="icon" />
        <input placeholder="Search partners, HS codes, months…" />
        <span className="kbd">⌘ K</span>
      </div>

      <div className="topbar-actions">
        <div className="seg" role="tablist" aria-label="Flow">
          <button
            type="button"
            role="tab"
            aria-selected={flow === 'import'}
            className={flow === 'import' ? 'on' : ''}
            onClick={() => onFlowChange('import')}
          >
            Imports
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={flow === 'export'}
            className={flow === 'export' ? 'on' : ''}
            onClick={() => onFlowChange('export')}
          >
            Exports
          </button>
        </div>

        <div className="seg" role="tablist" aria-label="Metric">
          <button
            type="button"
            role="tab"
            aria-selected={metric === 'abs'}
            className={metric === 'abs' ? 'on' : ''}
            onClick={() => onMetricChange('abs')}
          >
            USD
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={metric === 'share'}
            className={metric === 'share' ? 'on' : ''}
            onClick={() => onMetricChange('share')}
          >
            Share %
          </button>
        </div>

        <div className="scrubber" role="group" aria-label="Continent filter">
          <Icon name="calendar" size={14} style={{ color: 'var(--tf-fg-2)' }} />
          <select
            value={continent}
            onChange={(e) => onContinentChange(e.target.value)}
            className="tf-select"
            style={{ border: 0, background: 'transparent', padding: '0 4px' }}
            aria-label="Continent"
          >
            {['All', 'Africa', 'Americas', 'Asia', 'Europe', 'Oceania'].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <button type="button" className="tf-btn" title="Filter">
          <Icon name="filter" size={14} />
          Filter
        </button>
        <button type="button" className="tf-btn tf-btn-primary" title="Download data">
          <Icon name="download" size={14} />
          Download
        </button>
      </div>
    </header>
  );
}
