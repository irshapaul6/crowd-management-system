import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, House, LogOut, MapPin, Menu, SquareArrowOutUpRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSite } from '../context/SiteContext';
import { API_MODE } from '../lib/config';
import { getHealth, getSecureHealth } from '../lib/api';
import { demoAlerts } from '../lib/demoData';
import type { CrowdAlert } from '../types';

const alertTime = (timestamp: string) => new Date(timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export default function AppShell() {
  const { user, logout } = useAuth();
  const { sites, selectedSite, selectedSiteId, setSelectedSiteId, loadingSites, siteError } = useSite();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [siteMenuOpen, setSiteMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [recentAlerts, setRecentAlerts] = useState<CrowdAlert[]>(API_MODE ? [] : demoAlerts);
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const pageTitle = location.pathname.includes('entries') ? 'Crowd Entries' : 'Overview';

  useEffect(() => {
    const onCrowdAlert = (event: Event) => {
      const alert = (event as CustomEvent<CrowdAlert>).detail;
      if (!alert) return;
      setRecentAlerts((current) => [alert, ...current].slice(0, 8));
    };
    window.addEventListener('crowd:alert', onCrowdAlert);
    return () => window.removeEventListener('crowd:alert', onCrowdAlert);
  }, []);

  useEffect(() => {
    if (!API_MODE) return;
    let active = true;
    Promise.all([getHealth(), getSecureHealth()])
      .then(() => { if (active) setApiHealthy(true); })
      .catch(() => { if (active) setApiHealthy(false); });
    return () => { active = false; };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {mobileOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand-row">
          <img className="sidebar-brand-logo" src="/kloudspot-wordmark.png" alt="Kloudspot" />
          <button className="sidebar-menu-toggle" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={17} /></button>
          <button className="sidebar-menu-desktop" onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} aria-label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}><Menu size={16} /></button>
        </div>
        <nav className="side-nav" aria-label="Main navigation">
          <NavLink to="/overview" onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <House size={17} /><span>Overview</span>
          </NavLink>
          <NavLink to="/entries" onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <SquareArrowOutUpRight size={16} /><span>Crowd Entries</span>
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <button className="logout-link" onClick={handleLogout}><LogOut size={17} /><span>Logout</span></button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
            <div className="product-name">Crowd Solutions</div>
            <div className="topbar-divider" />
            <div className="site-menu-wrap">
              <button className="site-select" onClick={() => setSiteMenuOpen((open) => !open)} aria-expanded={siteMenuOpen} disabled={loadingSites || sites.length === 0}>
                <MapPin size={14}/><span>{loadingSites ? 'Loading sites…' : selectedSite?.name || (siteError ? 'Sites unavailable' : 'Select site')}</span><ChevronDown size={14}/>
              </button>
              {siteMenuOpen && (
                <div className="site-dropdown">
                  {sites.map((site) => (
                    <button key={site.id} onClick={() => { setSelectedSiteId(site.id); setSiteMenuOpen(false); }} className={site.id === selectedSiteId ? 'selected' : ''}>
                      {site.name}{site.id === selectedSiteId && <span>Selected</span>}
                    </button>
                  ))}
                  {sites.length === 0 && <div className="site-dropdown-empty">{siteError || 'No sites available'}</div>}
                </div>
              )}
            </div>
            <span className="topbar-page-title">{pageTitle}</span>
          </div>
          <div className="topbar-actions">
            {API_MODE && <span className={`api-health ${apiHealthy === null ? 'checking' : apiHealthy ? 'healthy' : 'unhealthy'}`}>{apiHealthy === null ? 'API checking' : apiHealthy ? 'API connected' : 'API unavailable'}</span>}
            <div className="language-switch"><span className="language-active">En</span><span>ع</span></div>
            <div className="notification-wrap">
              <button className="topbar-icon-button notification-button" onClick={() => setAlertsOpen((open) => !open)} aria-label="View notifications" aria-expanded={alertsOpen} title="View alerts">
                <Bell size={19} /><i />
              </button>
              {alertsOpen && (
                <section className="notification-dropdown" aria-label="Recent crowd alerts">
                  <header className="notification-dropdown-head"><strong>Notifications</strong><button onClick={() => setRecentAlerts([])}>Clear all</button></header>
                  <div className="notification-dropdown-list">
                    {recentAlerts.slice(0, 5).map((alert) => (
                      <article className="notification-dropdown-item" key={alert.id}>
                        <span className={`notification-severity-dot ${alert.severity}`} />
                        <div><strong>Visitor {alert.action} detected</strong><span>{alert.zone} · {alert.site}</span></div>
                        <time>{alertTime(alert.timestamp)}</time>
                      </article>
                    ))}
                    {recentAlerts.length === 0 && <p className="notification-empty">No recent alerts.</p>}
                  </div>
                  <footer className="notification-dropdown-foot">
                    <span>{API_MODE ? 'Live event notifications' : 'Simulated event notifications'}</span>
                    {pageTitle === 'Overview' && <button onClick={() => { window.dispatchEvent(new Event('crowd:toggle-simulator')); setAlertsOpen(false); }}>Start / stop simulator</button>}
                  </footer>
                </section>
              )}
            </div>
            <img className="topbar-avatar" src="/profile-avatar.webp" alt={`Signed in as ${user?.name || 'Administrator'}`} />
          </div>
        </header>
        <div className="page-content"><Outlet /></div>
      </main>
    </div>
  );
}
