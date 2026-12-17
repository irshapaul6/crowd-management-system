import type { SeriesPoint } from '../types';

function makePath(values: number[], width: number, height: number, maxValue: number, pad = 8, endX = width - pad) {
  if (!values.length) return '';
  const max = Math.max(maxValue, 1);
  return values.map((value, index) => {
    const x = pad + (index / Math.max(1, values.length - 1)) * (endX - pad);
    const y = height - pad - (Math.max(0, value) / max) * (height - pad * 2);
    return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
}

const occupancyGridX = [8, 82, 156, 230, 304, 378, 452, 526, 600, 674, 752];
const demographicGridX = [8, 78, 148, 219, 289, 360, 430, 501, 571, 642, 712];

export function OccupancyChart({ data }: { data: SeriesPoint[] }) {
  const values = data.map((point) => point.value);
  const liveMarkerX = 646;
  const seriesEndX = 628;
  const path = makePath(values, 760, 190, 250, 8, seriesEndX);
  const area = path ? `${path} L ${seriesEndX} 182 L 8 182 Z` : '';
  return (
    <div className="reference-chart occupancy-reference-chart">
      <div className="chart-y-axis-wrap">
        <span className="chart-y-axis-title">Count</span>
        <div className="chart-y-labels"><span>250</span><span>200</span><span>150</span><span>100</span><span>50</span></div>
      </div>
      <div className="reference-chart-main">
        <svg viewBox="0 0 760 190" className="line-chart" role="img" aria-label="Overall occupancy timeline">
          <defs><linearGradient id="occArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#78b4ae" stopOpacity=".18"/><stop offset="100%" stopColor="#78b4ae" stopOpacity=".02"/></linearGradient></defs>
          {occupancyGridX.map((x) => <line key={`v-${x}`} x1={x} y1="8" x2={x} y2="182" className="grid-line chart-vertical-grid"/>)}
          {[8, 51, 94, 137, 182].map((y) => <line key={`h-${y}`} x1="8" y1={y} x2="752" y2={y} className="grid-line"/>)}
          {area && <path d={area} fill="url(#occArea)" />}
          <path d={path} className="occupancy-path" />
          <line x1={liveMarkerX} y1="8" x2={liveMarkerX} y2="182" className="live-marker-line" />
          <rect x={liveMarkerX - 8} y="2" width="16" height="29" rx="3" className="live-marker-pill" />
          <text x={liveMarkerX} y="22" textAnchor="middle" className="live-marker-text" transform={`rotate(-90 ${liveMarkerX} 22)`}>LIVE</text>
        </svg>
        <div className="chart-x-labels">{['8:00', '9:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'].map((label) => <span key={label}>{label}</span>)}</div>
        <div className="chart-x-axis-title">Time</div>
      </div>
    </div>
  );
}

export function DemographicsChart({ data }: { data: SeriesPoint[] }) {
  const male = makePath(data.map((point) => point.male ?? 0), 720, 180, 330, 8);
  const female = makePath(data.map((point) => point.female ?? 0), 720, 180, 330, 8);
  const last = data[data.length - 1];
  return (
    <div className="reference-chart demo-reference-chart">
      <div className="chart-y-axis-wrap">
        <span className="chart-y-axis-title">Count</span>
        <div className="chart-y-labels"><span>330</span><span>250</span><span>200</span><span>150</span><span>100</span><span>50</span><span>0</span></div>
      </div>
      <div className="reference-chart-main">
        <svg viewBox="0 0 720 180" className="line-chart" role="img" aria-label="Male and female demographics over time">
          {demographicGridX.map((x) => <line key={`v-${x}`} x1={x} y1="8" x2={x} y2="172" className="grid-line chart-vertical-grid"/>)}
          {[8, 35, 63, 90, 118, 145, 172].map((y) => <line key={`h-${y}`} x1="8" y1={y} x2="712" y2={y} className="grid-line"/>)}
          <path d={male} className="male-path" />
          <path d={female} className="female-path" />
          {last && <><circle cx="712" cy={172 - ((last.male ?? 0) / 330) * 164} r="3.5" className="male-dot"/><circle cx="712" cy={172 - ((last.female ?? 0) / 330) * 164} r="3.5" className="female-dot"/></>}
        </svg>
        <div className="chart-x-labels">{['8:00', '9:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'].map((label) => <span key={label}>{label}</span>)}</div>
        <div className="chart-x-axis-title">Time</div>
      </div>
    </div>
  );
}

function PersonGlyph({ female = false }: { female?: boolean }) {
  return (
    <svg viewBox="0 0 12 18" width="12" height="18" aria-hidden="true" focusable="false">
      <circle cx="6" cy="2.8" r="2.2" fill="currentColor" />
      {female ? (
        <>
          <path d="M4.1 5.5h3.8l1.2 5.1H2.9l1.2-5.1Z" fill="currentColor" />
          <path d="M4.2 10.2h1.5v6.8H4.2zM6.3 10.2h1.5v6.8H6.3z" fill="currentColor" />
          <path d="M3.5 6.1 1.8 10h1.4l1.2-2.8M8.5 6.1l1.7 3.9H8.8L7.6 7.2" fill="currentColor" />
        </>
      ) : (
        <>
          <path d="M4.1 5.4h3.8l1.1 5.4H2.9l1.2-5.4Z" fill="currentColor" />
          <path d="M3.6 10h1.6v7H3.6zM6.8 10h1.6v7H6.8z" fill="currentColor" />
          <path d="M3.7 5.8 1.6 10h1.5l1.4-2.7M8.3 5.8l2.1 4.2H8.9L7.5 7.3" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

export function DonutChart({ male, female }: { male: number; female: number }) {
  const circumference = 2 * Math.PI * 44;
  const total = male + female;
  const gap = 7;
  const maleLength = circumference * (total > 0 ? male / total : 0);
  const femaleLength = circumference * (total > 0 ? female / total : 0);
  const maleArc = Math.max(0, maleLength - gap);
  const femaleArc = Math.max(0, femaleLength - gap);
  return (
    <div className="donut-holder">
      <svg viewBox="0 0 120 120" className="donut" role="img" aria-label={`Demographics: ${male}% male and ${female}% female`}>
        <circle cx="60" cy="60" r="44" fill="none" stroke="#edf4f3" strokeWidth="12" />
        <circle cx="60" cy="60" r="44" fill="none" stroke="#80b7b2" strokeWidth="12" strokeDasharray={`${maleArc} ${circumference - maleArc}`} strokeLinecap="round" transform="rotate(-90 60 60)" />
        <circle cx="60" cy="60" r="44" fill="none" stroke="#b8dfdb" strokeWidth="12" strokeDasharray={`${femaleArc} ${circumference - femaleArc}`} strokeDashoffset={-(maleLength + gap / 2)} strokeLinecap="round" transform="rotate(-90 60 60)" />
        <text x="60" y="54" textAnchor="middle" className="donut-sub">Total Crowd</text>
        <text x="60" y="69" textAnchor="middle" className="donut-total">100%</text>
      </svg>
      <div className="donut-legend">
        <div><PersonGlyph/><span>{male}% Males</span></div>
        <div><PersonGlyph female/><span>{female}% Females</span></div>
      </div>
    </div>
  );
}
