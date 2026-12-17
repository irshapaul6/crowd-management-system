import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { API_MODE } from '../lib/config';
import { getSite, getSites } from '../lib/api';
import type { SiteRecord } from '../lib/api';
import { useAuth } from './AuthContext';

type SiteContextValue = {
  sites: SiteRecord[];
  selectedSiteId: string;
  selectedSite: SiteRecord | null;
  setSelectedSiteId: (id: string) => void;
  loadingSites: boolean;
  siteError: string;
};

const SiteContext = createContext<SiteContextValue | null>(null);
const DEMO_SITES: SiteRecord[] = [{ id: 'demo-avenue-mall', name: 'Avenue Mall' }];

export function SiteProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [sites, setSites] = useState<SiteRecord[]>(API_MODE ? [] : DEMO_SITES);
  const [selectedSiteId, setSelectedSiteId] = useState(API_MODE ? '' : DEMO_SITES[0].id);
  const [loadingSites, setLoadingSites] = useState(false);
  const [siteError, setSiteError] = useState('');

  useEffect(() => {
    if (!API_MODE || !isAuthenticated) return;
    let active = true;
    setLoadingSites(true);
    setSiteError('');
    getSites()
      .then((items) => {
        if (!active) return;
        setSites(items);
        setSelectedSiteId((current) => items.some((site) => site.id === current) ? current : (items[0]?.id ?? ''));
        if (!items.length) setSiteError('The API returned no sites.');
      })
      .catch((error: unknown) => {
        if (!active) return;
        setSiteError(error instanceof Error ? error.message : 'Unable to load sites.');
      })
      .finally(() => { if (active) setLoadingSites(false); });
    return () => { active = false; };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!API_MODE || !isAuthenticated || !selectedSiteId) return;
    let active = true;
    getSite(selectedSiteId).then((detail) => {
      if (!active) return;
      setSites((current) => current.map((site) => site.id === detail.id ? { ...site, ...detail } : site));
    }).catch(() => {
      // The site list remains usable if the optional detail endpoint is unavailable.
    });
    return () => { active = false; };
  }, [isAuthenticated, selectedSiteId]);

  const selectedSite = sites.find((site) => site.id === selectedSiteId) ?? null;
  const value = useMemo(() => ({ sites, selectedSiteId, selectedSite, setSelectedSiteId, loadingSites, siteError }), [sites, selectedSiteId, selectedSite, loadingSites, siteError]);
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const context = useContext(SiteContext);
  if (!context) throw new Error('useSite must be used within SiteProvider');
  return context;
}
