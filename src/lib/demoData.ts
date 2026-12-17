import type { CrowdAlert, DashboardData, PaginatedEntries, VisitorEntry } from '../types';

export const demoDashboard: DashboardData = {
  occupancy: { value: 734, change: 10, comparisonLabel: 'More than yesterday' },
  footfall: { value: 2436, change: -10, comparisonLabel: 'Less than yesterday' },
  dwell: { value: '08min 30sec', change: 6, comparisonLabel: 'More than yesterday' },
  occupancySeries: [
    { label: '8:00', value: 151 }, { label: '8:30', value: 157 }, { label: '9:00', value: 154 },
    { label: '9:30', value: 158 }, { label: '10:00', value: 160 }, { label: '10:30', value: 158 },
    { label: '11:00', value: 164 }, { label: '11:30', value: 168 }, { label: '12:00', value: 171 },
    { label: '12:30', value: 166 }, { label: '13:00', value: 159 }, { label: '13:30', value: 171 },
    { label: '14:00', value: 178 }, { label: '14:30', value: 182 }, { label: '15:00', value: 176 },
    { label: '15:30', value: 174 }, { label: '16:00', value: 183 }, { label: '16:30', value: 190 },
  ],
  demographicsSeries: [
    { label: '8:00', value: 310, male: 175, female: 135 }, { label: '8:30', value: 316, male: 180, female: 136 },
    { label: '9:00', value: 312, male: 177, female: 135 }, { label: '9:30', value: 320, male: 183, female: 137 },
    { label: '10:00', value: 326, male: 187, female: 139 }, { label: '10:30', value: 329, male: 190, female: 139 },
    { label: '11:00', value: 334, male: 194, female: 140 }, { label: '11:30', value: 338, male: 197, female: 141 },
    { label: '12:00', value: 332, male: 192, female: 140 }, { label: '12:30', value: 340, male: 199, female: 141 },
    { label: '13:00', value: 345, male: 203, female: 142 }, { label: '13:30', value: 348, male: 204, female: 144 },
    { label: '14:00', value: 341, male: 199, female: 142 }, { label: '14:30', value: 350, male: 207, female: 143 },
    { label: '15:00', value: 356, male: 211, female: 145 }, { label: '15:30', value: 354, male: 209, female: 145 },
    { label: '16:00', value: 360, male: 214, female: 146 }, { label: '16:30', value: 368, male: 219, female: 149 },
  ],
  maleShare: 55,
  femaleShare: 45,
};

const visitorNames = [
  'Alice Johnson', 'Brian Smith', 'Catherine Lee', 'David Brown', 'Eva White',
  'Frank Green', 'Grace Taylor', 'Henry Wilson', 'Isabella Martinez', 'Jack Thompson',
  'Katherine Anderson', 'Liam Davis', 'Mia Thomas', 'Noah Martin', 'Olivia Garcia',
  'Ethan Robinson', 'Amelia Clark', 'Lucas Lewis', 'Sophia Walker', 'Mason Hall',
];
const entryTimes = [
  [11, 5], [11, 3], [11, 0], [10, 50], [11, 20], [11, 50], [10, 50], [10, 50], [10, 50], [10, 50],
];
const now = new Date();
const makeLocalTime = (hour: number, minute: number, offsetDays = 0) => {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offsetDays, hour, minute, 0, 0);
  return date.toISOString();
};

export const demoEntries: VisitorEntry[] = Array.from({ length: 48 }, (_, index) => {
  const name = visitorNames[index % visitorNames.length];
  const [baseHour, baseMinute] = entryTimes[index % entryTimes.length];
  const totalMinutes = baseHour * 60 + baseMinute - Math.floor(index / 10) * 9;
  const entryHour = Math.floor(totalMinutes / 60);
  const entryMinute = totalMinutes % 60;
  const isInside = index < 3 || (index >= 10 && index % 7 === 0);
  const duration = index === 4 ? 10 : 20;
  const entryTime = makeLocalTime(entryHour, entryMinute, index > 30 ? 1 : 0);
  const exitTime = isInside ? null : new Date(new Date(entryTime).getTime() + duration * 60_000).toISOString();

  return {
    id: `VIS-${String(2400 + index).padStart(5, '0')}`,
    name,
    gender: index % 2 === 0 ? 'Female' : 'Male',
    entryTime,
    exitTime,
    dwellTime: exitTime ? `00:${String(duration).padStart(2, '0')}` : '--',
  };
});

export function getDemoEntries(page: number, pageSize: number): PaginatedEntries {
  const start = (page - 1) * pageSize;
  return {
    rows: demoEntries.slice(start, start + pageSize),
    page,
    pageSize,
    total: demoEntries.length,
    totalPages: Math.ceil(demoEntries.length / pageSize),
  };
}

const minsAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
export const demoAlerts: CrowdAlert[] = [
  { id: 'a1', action: 'entry', zone: 'Main Entrance', site: 'Avenue Mall', severity: 'low', timestamp: minsAgo(2) },
  { id: 'a2', action: 'exit', zone: 'Food Court', site: 'Avenue Mall', severity: 'low', timestamp: minsAgo(7) },
  { id: 'a3', action: 'entry', zone: 'West Wing', site: 'Avenue Mall', severity: 'medium', timestamp: minsAgo(15) },
];
