import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { demoEntries } from '../lib/demoData';
import { API_MODE } from '../lib/config';
import { getEntryExit, getLocalTodayRange } from '../lib/api';
import { normalizeEntryExit } from '../lib/normalizeApi';
import { useSite } from '../context/SiteContext';
import type { VisitorEntry } from '../types';

const formatTime = (value: string | null) => {
  if (!value || value === '--') return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).format(date);
};

export default function EntriesPage() {
  const { selectedSiteId } = useSite();
  const [page, setPage] = useState(1);
  const pageSize = 11;
  const [apiRows, setApiRows] = useState<VisitorEntry[]>([]);
  const [apiTotal, setApiTotal] = useState(0);
  const [apiTotalPages, setApiTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!API_MODE || !selectedSiteId) return;
    let active = true;
    setLoading(true);
    setError('');
    getEntryExit({ siteId: selectedSiteId, ...getLocalTodayRange(), page, pageSize })
      .then((payload) => {
        if (!active) return;
        const result = normalizeEntryExit(payload, page, pageSize);
        setApiRows(result.rows);
        setApiTotal(result.total);
        setApiTotalPages(Math.max(1, result.totalPages));
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setApiRows([]);
        setApiTotal(0);
        setApiTotalPages(1);
        setError(reason instanceof Error ? reason.message : 'Unable to load visitor records.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, selectedSiteId]);

  const demoTotalPages = Math.max(1, Math.ceil(demoEntries.length / pageSize));
  const demoRows = useMemo(() => demoEntries.slice((page - 1) * pageSize, page * pageSize), [page]);
  const rows = API_MODE ? apiRows : demoRows;
  const totalPages = API_MODE ? apiTotalPages : demoTotalPages;
  const total = API_MODE ? apiTotal : demoEntries.length;
  const today = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());

  const goToPage = (next: number) => setPage(Math.min(totalPages, Math.max(1, next)));
  const pageNumbers = totalPages <= 5 ? Array.from({ length: totalPages }, (_, index) => index + 1) : [1, 2, 3, -1, totalPages];

  return (
    <div className="entries-page">
      <div className="page-title-row">
        <h1>Overview</h1>
        <div className="date-control" aria-label={`Today, ${today}`}><CalendarDays size={16}/><span>Today</span></div>
      </div>
      {error && <div className="api-inline-message" role="alert">{error}</div>}
      <section className="reference-panel entries-table-panel">
        <div className="table-scroll">
          <table className="reference-entries-table">
            <thead><tr><th>Name</th><th>Sex</th><th>Entry</th><th>Exit</th><th>Dwell Time</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={5} className="table-message">Loading visitor records…</td></tr>}
              {!loading && rows.length === 0 && <tr><td colSpan={5} className="table-message">{API_MODE ? 'No visitor records found for this period.' : 'No visitor records.'}</td></tr>}
              {!loading && rows.map((row: VisitorEntry, index) => (
                <tr key={row.id}>
                  <td><div className="entry-person"><img className="person-avatar" src={`/visitor-${(index % 11) + 1}.webp`} alt="" loading="lazy"/><span>{row.name}</span></div></td>
                  <td>{row.gender}</td>
                  <td>{formatTime(row.entryTime)}</td>
                  <td>{formatTime(row.exitTime)}</td>
                  <td>{row.dwellTime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="reference-pagination" aria-label={`Visitor records pagination, ${total} total records`}>
          <button className="pagination-arrow" onClick={() => goToPage(page - 1)} disabled={page === 1 || loading} aria-label="Previous page"><ChevronLeft size={18}/></button>
          {pageNumbers.map((number, index) => number === -1
            ? <span className="pagination-ellipsis" key={`ellipsis-${index}`}>…</span>
            : <button key={number} onClick={() => goToPage(number)} disabled={loading} className={`page-number ${page === number ? 'current' : ''}`} aria-current={page === number ? 'page' : undefined}>{number}</button>)}
          <button className="pagination-arrow" onClick={() => goToPage(page + 1)} disabled={page === totalPages || loading} aria-label="Next page"><ChevronRight size={18}/></button>
        </div>
      </section>
    </div>
  );
}
