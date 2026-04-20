'use client';

import Icon from './Icon';

const PRIMARY_NAV = [
  { id: 'dashboard', icon: 'globe', label: 'Dashboard' },
  { id: 'flows', icon: 'ship', label: 'Flows' },
  { id: 'price', icon: 'line-chart', label: 'Price Trends' },
  { id: 'partners', icon: 'bar-chart-3', label: 'Partners' },
  { id: 'alerts', icon: 'bell', label: 'Alerts', badge: 3 },
];

const DATA_NAV = [
  { id: 'pipeline', icon: 'database', label: 'Pipeline' },
  { id: 'reports', icon: 'file-text', label: 'Reports' },
  { id: 'docs', icon: 'book-open', label: 'Methodology' },
];

export default function Sidebar({ active, onNav }) {
  const renderItem = (it) => (
    <button
      key={it.id}
      type="button"
      className={'nav-item' + (active === it.id ? ' active' : '')}
      onClick={() => onNav?.(it.id)}
    >
      <Icon name={it.icon} />
      <span>{it.label}</span>
      {it.badge != null ? <span className="nav-badge">{it.badge}</span> : null}
    </button>
  );

  return (
    <aside className="sidebar">
      <div className="brand">
        <img src="/logo.svg" alt="Coffee Trade" />
        <span className="name">Coffee Trade</span>
      </div>
      <div className="workspace">
        <div className="workspace-icon">US</div>
        <span className="workspace-name">U.S. Trade Patterns</span>
        <Icon name="chevrons-up-down" size={14} style={{ color: 'var(--tf-fg-3)' }} />
      </div>
      <div className="nav-section">Analytics</div>
      {PRIMARY_NAV.map(renderItem)}
      <div className="nav-section">Data</div>
      {DATA_NAV.map(renderItem)}
      <div className="user">
        <div className="avatar">CS</div>
        <span className="user-name">Claude Studio</span>
        <Icon name="chevrons-up-down" size={14} style={{ color: 'var(--tf-fg-3)' }} />
      </div>
    </aside>
  );
}
