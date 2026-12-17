import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Bell, CalendarDays, Clock3, Footprints, Users, X } from 'lucide-react';
import { DemographicsChart, DonutChart, OccupancyChart } from '../components/Charts';
import { demoDashboard } from '../lib/demoData';
import { API_MODE } from '../lib/config';
import { getDemographics, getDwell, getFootfall, getLocalTodayRange, getOccupancy, startSimulator, stopSimulator } from '../lib/api';
import { normalizeApiDashboard } from '../lib/normalizeApi';
import { connectLiveEvents } from '../lib/eventClient';
import { useSite } from '../context/SiteContext';
import type { CrowdAlert, DashboardData, SeriesPoint } from '../types';

const zoneSeeds = [
  { name: 'North Entrance', count: 82, capacity: 140 },
  { name: 'Food Court', count: 96, capacity: 120 },
  { name: 'West Wing', count: 106, capacity: 160 },
];

const emptyDashboard: DashboardData = {
  occupancy: { value: '--' },
  footfall: { value: '--' },
  dwell: { value: '--' },
  occupancySeries: [],
  demographicsSeries: [],
  maleShare: 0,
  femaleShare: 0,
};

const timeLabel = () => new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
function makeSimulatedAlert(): CrowdAlert {
  const action = Math.random() < 0.56 ? 'entry' : 'exit';
  const roll = Math.random();
  const severity: CrowdAlert['severity'] = roll > 0.91 ? 'high' : roll > 0.66 ? 'medium' : 'low';
  const zone = zoneSeeds[Math.floor(Math.random() * zoneSeeds.length)];
  return {
    id: `sim-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    action,
    zone: zone.name,
    site: 'Avenue Mall',
    severity,
    timestamp: new Date().toISOString(),
  };
}

function Metric({ title, value, change, note, icon }: { title: string; value: string; change: number | null; note: string; icon: ReactNode }) {
  return (
    <article className="metric-card">
      <div className="metric-title">{title}<span className="metric-icon">{icon}</span></div>
      <div className="metric-value">{value}</div>
      {change !== null && <div className={`metric-change ${change < 0 ? 'down' : 'up'}`}>
        {change < 0 ? <ArrowDownRight size={13}/> : <ArrowUpRight size={13}/>}<span>{Math.abs(change)}% {note}</span>
      </div>}
    </article>
  );
}

export default function DashboardPage() {
  const { selectedSiteId } = useSite();
  const [data, setData] = useState<DashboardData>(API_MODE ? emptyDashboard : demoDashboard);
  const [notification, setNotification] = useState<CrowdAlert | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(API_MODE ? null : new Date());
  const [liveEventsEnabled, setLiveEventsEnabled] = useState(!API_MODE);
  const [eventConnected, setEventConnected] = useState(false);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [eventError, setEventError] = useState('');

  const addAlert = useCallback((alert: CrowdAlert) => {
    window.dispatchEvent(new CustomEvent<CrowdAlert>('crowd:alert', { detail: alert }));
    setNotification(alert);
    setUpdatedAt(new Date());
  }, []);

  const addOccupancy = useCallback((occupancy: number, label = timeLabel()) => {
    setData((current) => {
      const nextSeries: SeriesPoint[] = [...current.occupancySeries];
      const last = nextSeries[nextSeries.length - 1];
      if (last && last.label === label) nextSeries[nextSeries.length - 1] = { ...last, value: occupancy };
      else nextSeries.push({ label, value: occupancy });
      return { ...current, occupancy: { value: occupancy }, occupancySeries: nextSeries.slice(-24) };
    });
    setUpdatedAt(new Date());
  }, []);

  // Historical analytics are fetched from REST endpoints, independently of the live event stream.
  useEffect(() => {
    if (!API_MODE || !selectedSiteId) return;
    let active = true;
    const range = getLocalTodayRange();
    setApiLoading(true);
    setApiError('');
    Promise.allSettled([
      getFootfall({ siteId: selectedSiteId, ...range }),
      getDwell({ siteId: selectedSiteId, ...range }),
      getOccupancy({ siteId: selectedSiteId, ...range }),
      getDemographics({ siteId: selectedSiteId, ...range }),
    ]).then((results) => {
      if (!active) return;
      const [footfall, dwell, occupancy, demographics] = results;
      setData(normalizeApiDashboard(
        footfall.status === 'fulfilled' ? footfall.value : null,
        dwell.status === 'fulfilled' ? dwell.value : null,
        occupancy.status === 'fulfilled' ? occupancy.value : null,
        demographics.status === 'fulfilled' ? demographics.value : null,
      ));
      const failed = results.filter((result) => result.status === 'rejected').length;
      if (failed) setApiError(`${failed} analytics request${failed > 1 ? 's' : ''} failed. Check the API response mapping and server status.`);
    }).finally(() => { if (active) setApiLoading(false); });
    return () => { active = false; };
  }, [selectedSiteId]);

  // Actual Socket.IO listeners are used in API mode. The browser simulator is used only in demo mode.
  useEffect(() => {
    if (!API_MODE) return;
    const disconnect = connectLiveEvents({
      onAlert: addAlert,
      onOccupancy: (update) => addOccupancy(update.occupancy),
      onConnectionChange: (connected, message) => {
        setEventConnected(connected);
        setEventError(connected ? '' : message || 'Waiting for live event connection.');
      },
    });
    return disconnect;
  }, [addAlert, addOccupancy]);

  useEffect(() => {
    if (API_MODE || !liveEventsEnabled) return;
    const timer = window.setInterval(() => {
      const alert = makeSimulatedAlert();
      const delta = alert.action === 'entry' ? 1 + Math.floor(Math.random() * 3) : -(1 + Math.floor(Math.random() * 2));
      const currentOccupancy = Number(data.occupancy.value) || 0;
      addOccupancy(Math.max(0, currentOccupancy + delta));
      if (alert.action === 'entry') {
        setData((current) => ({ ...current, footfall: { ...current.footfall, value: (Number(current.footfall.value) || 0) + 1 } }));
      }
      addAlert(alert);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [liveEventsEnabled, addAlert, addOccupancy, data.occupancy.value]);

  useEffect(() => {
    if (!notification) return;
    const timeout = window.setTimeout(() => setNotification(null), 6500);
    return () => window.clearTimeout(timeout);
  }, [notification]);

  const toggleSimulator = useCallback(async () => {
    if (!API_MODE) {
      setLiveEventsEnabled((enabled) => !enabled);
      return;
    }
    try {
      if (liveEventsEnabled) await stopSimulator();
      else await startSimulator();
      setLiveEventsEnabled((enabled) => !enabled);
      setEventError('');
    } catch (error) {
      setEventError(error instanceof Error ? error.message : 'Unable to control the simulator.');
    }
  }, [liveEventsEnabled]);

  useEffect(() => {
    const handleToggle = () => { void toggleSimulator(); };
    window.addEventListener('crowd:toggle-simulator', handleToggle);
    return () => window.removeEventListener('crowd:toggle-simulator', handleToggle);
  }, [toggleSimulator]);

  const occupancy = typeof data.occupancy.value === 'number' ? data.occupancy.value.toLocaleString('en-IN') : String(data.occupancy.value);
  const footfall = typeof data.footfall.value === 'number' ? data.footfall.value.toLocaleString('en-IN') : String(data.footfall.value);
  const today = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
  const updateTime = updatedAt?.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) ?? 'Waiting for event';

  return (
    <div className="dashboard-page">
      {notification && (
        <div className={`live-toast severity-${notification.severity}`} role={notification.severity === 'high' ? 'alert' : 'status'} aria-live="polite">
          <div className="toast-icon">{notification.severity === 'high' ? <AlertTriangle size={18}/> : <Bell size={18}/>}</div>
          <div className="toast-copy"><strong>{notification.severity === 'high' ? 'High-priority crowd alert' : `Visitor ${notification.action} detected`}</strong><span>{notification.zone} · {notification.site} · {notification.severity.toUpperCase()} severity</span></div>
          <span className="toast-time">Just now</span>
          <button onClick={() => setNotification(null)} aria-label="Dismiss alert"><X size={16}/></button>
        </div>
      )}

      <div className="page-title-row">
        <h1>Overview</h1>
        <div className="date-control" aria-label={`Today, ${today}`}><CalendarDays size={16}/><span>Today</span></div>
      </div>

      {apiError && <div className="api-inline-message" role="status">{apiError}</div>}
      {eventError && API_MODE && <div className="api-inline-message" role="status">Live events: {eventError}</div>}

      <div className="content-section-label">Occupancy</div>
      <section className="metrics-strip" aria-label="Occupancy summary">
        <Metric title="Live Occupancy" value={occupancy} change={API_MODE ? null : 10} note="More than yesterday" icon={<Users size={16}/>} />
        <Metric title="Today’s Footfall" value={footfall} change={API_MODE ? null : -10} note="Less than yesterday" icon={<Footprints size={16}/>} />
        <Metric title="Avg Dwell Time" value={String(data.dwell.value)} change={API_MODE ? null : 6} note="More than yesterday" icon={<Clock3 size={16}/>} />
      </section>

      <section className="reference-panel occupancy-panel">
        <div className="reference-panel-heading"><h2>Overall Occupancy</h2><div className="reference-legend"><i/>Occupancy<span className="visually-hidden">{apiLoading ? 'Loading analytics' : `${API_MODE ? (eventConnected ? 'Socket.IO connected' : 'Waiting for Socket.IO') : 'Demo data'}; updated ${updateTime}`}</span></div></div>
        <OccupancyChart data={data.occupancySeries}/>
      </section>

      <div className="content-section-label demographics-title">Demographics</div>
      <div className="demographics-layout">
        <section className="reference-panel donut-panel">
          <div className="reference-panel-heading"><h2>Chart of Demographics</h2></div>
          <DonutChart male={data.maleShare} female={data.femaleShare}/>
        </section>
        <section className="reference-panel demographics-trend-panel">
          <div className="reference-panel-heading">
            <h2>Demographics Analysis</h2>
            <div className="trend-key"><span><i className="male-key"/>Male</span><span><i className="female-key"/>Female</span></div>
          </div>
          <DemographicsChart data={data.demographicsSeries}/>
        </section>
      </div>


    </div>
  );
}
