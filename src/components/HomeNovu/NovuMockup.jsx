import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';

const NAV_KEYS = ['overview', 'orders', 'clients', 'catalog', 'settings'];

const BARS = [16, 24, 20, 32, 28, 42, 36, 50, 44, 56, 52, 62];
const LINE_PATH = `M${BARS.map((height, index) => `${16 + index * 22} ${70 - height}`).join(' L')}`;
const AXIS_LABELS = [
  { x: 16, label: '01' },
  { x: 82, label: '08' },
  { x: 148, label: '15' },
  { x: 214, label: '22' },
  { x: 258, label: '29' },
];
const SPARKS = [
  { points: '2,17 10,14 18,15 26,10 34,12 42,7 54,4', dot: [54, 4] },
  { points: '2,15 10,16 18,11 26,13 34,9 42,10 54,6', dot: [54, 6] },
  { points: '2,18 10,15 18,16 26,12 34,8 42,10 54,3', dot: [54, 3] },
];
const BREAKDOWN_WIDTHS = [0.42, 0.34, 0.24];

const SparkGlyph = () => (
  <svg viewBox="0 0 28 28" aria-hidden="true" focusable="false">
    <path d="M14 3v22M3 14h22M6.2 6.2l15.6 15.6M21.8 6.2 6.2 21.8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

const SearchGlyph = () => (
  <svg viewBox="0 0 14 14" aria-hidden="true" focusable="false">
    <circle cx="6" cy="6" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
    <path d="m9 9 3 3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

const BagGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M3.6 5.6h8.8l-.8 7.2H4.4l-.8-7.2Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M6 5.6V4.2a2 2 0 0 1 4 0v1.4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

function navGlyph(key) {
  switch (key) {
    case 'overview':
      return (
        <>
          <rect x="2.5" y="2.5" width="4.4" height="4.4" rx="1" />
          <rect x="9.1" y="2.5" width="4.4" height="4.4" rx="1" />
          <rect x="2.5" y="9.1" width="4.4" height="4.4" rx="1" />
          <rect x="9.1" y="9.1" width="4.4" height="4.4" rx="1" />
        </>
      );
    case 'orders':
      return (
        <>
          <path d="M3.8 5.6h8.4l-.8 6.8H4.6l-.8-6.8Z" />
          <path d="M6 5.6V4.3a2 2 0 0 1 4 0v1.3" />
        </>
      );
    case 'clients':
      return (
        <>
          <circle cx="8" cy="5.9" r="2.4" />
          <path d="M3.4 13c.6-2.2 2.4-3.4 4.6-3.4S12 10.8 12.6 13" />
        </>
      );
    case 'catalog':
      return (
        <>
          <path d="M3 5.2 8 3l5 2.2v5.6L8 13l-5-2.2V5.2Z" />
          <path d="M3 5.2 8 7.4l5-2.2M8 7.4V13" />
        </>
      );
    default:
      return (
        <>
          <circle cx="8" cy="8" r="2.2" />
          <path d="M8 2.6v1.6M8 11.8v1.6M2.6 8h1.6M11.8 8h1.6M4.2 4.2l1.1 1.1M10.7 10.7l1.1 1.1M11.8 4.2l-1.1 1.1M5.3 10.7l-1.1 1.1" />
        </>
      );
  }
}

const initialsOf = (name) => String(name || '')
  .split(/\s+/)
  .filter(Boolean)
  .map((part) => part[0])
  .join('')
  .slice(0, 2)
  .toUpperCase();

const NovuMockup = forwardRef(function NovuMockup({ staticMode = false }, ref) {
  const { t } = useTranslation();
  const raw = t('novu.mockup', { returnObjects: true });
  const mk = raw && typeof raw === 'object' ? raw : {};
  const kpis = Array.isArray(mk.kpis) ? mk.kpis : [];
  const splitItems = Array.isArray(mk.breakdown?.items) ? mk.breakdown.items : [];
  const orderRows = Array.isArray(mk.activity?.rows) ? mk.activity.rows : [];
  const statuses = mk.activity?.statuses || {};

  return (
    <div className={`nv-mockup${staticMode ? ' is-static' : ''}`} ref={ref} data-testid="novu-mockup">
      <div className="nv-mk-piece nv-mk-shell" data-piece="shell">
        <div className="nv-mk-shell-draft">
          <span className="nv-mk-draft-tag">{mk.draftTag}</span>
        </div>
        <div className="nv-mk-shell-solid">
          <div className="nv-mk-titlebar">
            <div className="nv-mk-dots"><i /><i /><i /></div>
            <div className="nv-mk-search"><SearchGlyph /><span>{mk.search}</span></div>
            <div className="nv-mk-account"><span>JB</span></div>
          </div>
          <div className="nv-mk-body">
            <aside className="nv-mk-side">
              <div className="nv-mk-brand"><SparkGlyph /><span>{mk.appName}</span></div>
              <ul className="nv-mk-nav">
                {NAV_KEYS.map((key, index) => (
                  <li key={key} className={`nv-mk-nav-item${index === 0 ? ' is-active' : ''}`}>
                    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                      {navGlyph(key)}
                    </svg>
                    <span>{mk.nav?.[key]}</span>
                  </li>
                ))}
              </ul>
            </aside>
            <div className="nv-mk-main">
              <div className="nv-mk-main-head">
                <h3 className="nv-mk-title">{mk.overview}</h3>
                <div className="nv-mk-head-tools">
                  <span className="nv-mk-period">{mk.period}</span>
                  <span className="nv-mk-new">{mk.newAction}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {kpis.map((kpi, index) => (
        <div
          key={kpi.label || index}
          className={`nv-mk-piece nv-mk-card nv-mk-kpi nv-mk-kpi--${index + 1}`}
          data-piece={`kpi${index + 1}`}
        >
          <div className="nv-mk-kpi-main">
            <span className="nv-mk-kpi-label">{kpi.label}</span>
            <span className="nv-mk-kpi-value">
              {kpi.value}
              {kpi.unit ? <small>{kpi.unit}</small> : null}
            </span>
            <span className="nv-mk-kpi-delta">{kpi.delta}</span>
          </div>
          <svg className="nv-mk-spark" viewBox="0 0 56 22" aria-hidden="true" focusable="false">
            <polyline points={SPARKS[index]?.points} />
            <circle cx={SPARKS[index]?.dot?.[0]} cy={SPARKS[index]?.dot?.[1]} r="2" />
          </svg>
        </div>
      ))}

      <div className="nv-mk-piece nv-mk-card nv-mk-chart" data-piece="chart">
        <div className="nv-mk-card-head">
          <span className="nv-mk-card-title">{mk.chart?.title}</span>
          <span className="nv-mk-legend">
            <i className="is-hot" />{mk.chart?.legend}<i />{mk.chart?.legendAlt}
          </span>
        </div>
        <svg className="nv-mk-chart-svg" viewBox="0 0 282 80" aria-hidden="true" focusable="false">
          {[8, 28, 48, 70].map((y) => (
            <line key={y} className="nv-mk-grid" x1="0" x2="282" y1={y} y2={y} />
          ))}
          {BARS.map((height, index) => (
            <rect
              key={index}
              className={`nv-mk-bar${index >= 8 ? ' is-hot' : ''}`}
              x={10 + index * 22}
              y={70 - height}
              width="12"
              height={height}
              rx="2.5"
            />
          ))}
          <path className="nv-mk-line" d={LINE_PATH} />
          {AXIS_LABELS.map(({ x, label }) => (
            <text key={label} className="nv-mk-axis" x={x} y="79" textAnchor="middle">{label}</text>
          ))}
        </svg>
      </div>

      <div className="nv-mk-piece nv-mk-card nv-mk-split" data-piece="split">
        <span className="nv-mk-card-title">{mk.breakdown?.title}</span>
        <ul className="nv-mk-split-list">
          {splitItems.map((item, index) => (
            <li key={item.label || index}>
              <div className="nv-mk-split-row">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
              <span className={`nv-mk-progress${index === 1 ? ' is-hot' : ''}`}>
                <i style={{ '--w': BREAKDOWN_WIDTHS[index] ?? 0.3 }} />
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="nv-mk-piece nv-mk-card nv-mk-list" data-piece="list">
        <div className="nv-mk-card-head">
          <span className="nv-mk-card-title">{mk.activity?.title}</span>
          <span className="nv-mk-link">{mk.activity?.all}</span>
        </div>
        <ul className="nv-mk-orders">
          {orderRows.map((row, index) => (
            <li key={`${row.name}-${index}`}>
              <span className={`nv-mk-avatar nv-mk-avatar--${index}`}>{initialsOf(row.name)}</span>
              <span className="nv-mk-order-name">{row.name}</span>
              <span className="nv-mk-order-detail">{row.detail}</span>
              <span className={`nv-mk-status nv-mk-status--${row.status}`}>{statuses[row.status]}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="nv-mk-piece nv-mk-notify" data-piece="notify">
        <span className="nv-mk-notify-icon"><BagGlyph /></span>
        <span className="nv-mk-notify-text">
          <small>{mk.notify?.label}</small>
          <strong>{mk.notify?.value}</strong>
        </span>
      </div>

      <div className="nv-mk-piece nv-mk-chip" data-piece="chip">
        <SparkGlyph />
        <span>
          <small>{mk.chip?.label}</small>
          <strong>{mk.chip?.value}</strong>
        </span>
      </div>

      <div className="nv-mk-piece nv-mk-live" data-piece="live">
        <i className="nv-mk-live-dot" />
        <span>{mk.live}</span>
      </div>
    </div>
  );
});

export default NovuMockup;
