export type Metric = {
  value: number | string;
  change?: number;
  comparisonLabel?: string;
  suffix?: string;
};

export type SeriesPoint = { label: string; value: number; male?: number; female?: number };

export type VisitorEntry = {
  id: string;
  name: string;
  gender: string;
  entryTime: string;
  exitTime: string | null;
  dwellTime: string;
};

export type CrowdAlert = {
  id: string;
  action: 'entry' | 'exit' | string;
  zone: string;
  site: string;
  severity: 'low' | 'medium' | 'high' | string;
  timestamp: string;
};

export type DashboardData = {
  occupancy: Metric;
  footfall: Metric;
  dwell: Metric;
  occupancySeries: SeriesPoint[];
  demographicsSeries: SeriesPoint[];
  maleShare: number;
  femaleShare: number;
};

export type PaginatedEntries = {
  rows: VisitorEntry[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};
