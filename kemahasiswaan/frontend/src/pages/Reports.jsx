import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import Loading from '../components/Loading.jsx';
import Pagination from '../components/Pagination.jsx';
import { fmtDateTime, STATUS } from '../utils/format.js';

const KEYS = Object.keys(STATUS);

function Breakdown({ title, rows }) {
  return (
    <div className="card mb-3">
      <div className="card-header">{title}</div>
      <div className="table-responsive">
        <table className="table mb-0 align-middle">
          <thead><tr><th>Nama</th><th>Total</th>{KEYS.map((k) => <th key={k}>{STATUS[k]}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}><td>{r.shortName || r.name}</td><td className="fw-semibold">{r.total}</td>{KEYS.map((k) => <td key={k}>{r[k]}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Reports() {
  const toast = useToast();
  const [range, setRange] = useState({ dateFrom: '', dateTo: '' });
  const [applied, setApplied] = useState(range);
  const [sum, setSum] = useState(null);
  const [logs, setLogs] = useState({ items: [], totalPages: 1 });
  const [page, setPage] = useState(1);

  useEffect(() => {
    const params = Object.fromEntries(Object.entries(applied).filter(([, v]) => v));
    api.get('/reports/summary', { params }).then((r) => setSum(r.data)).catch((e) => toast.error(errMsg(e)));
  }, [applied]);

  useEffect(() => {
    api.get('/activity-logs', { params: { page } }).then((r) => setLogs(r.data)).catch((e) => toast.error(errMsg(e)));
  }, [page]);

  if (!sum) return <Loading />;

  return (
    <>
      <h1 className="page-title mb-1">Laporan &amp; Statistik</h1>
      <p className="text-muted">Statistik pelayanan administrasi berdasarkan tanggal pengajuan.</p>

      <form className="card mb-3" onSubmit={(e) => { e.preventDefault(); setApplied(range); }}>
        <div className="card-body row g-2 align-items-end">
          <div className="col-6 col-md-3"><label className="form-label small">Dari tanggal</label><input type="date" className="form-control" value={range.dateFrom} onChange={(e) => setRange({ ...range, dateFrom: e.target.value })} /></div>
          <div className="col-6 col-md-3"><label className="form-label small">Sampai tanggal</label><input type="date" className="form-control" value={range.dateTo} onChange={(e) => setRange({ ...range, dateTo: e.target.value })} /></div>
          <div className="col-12 col-md-3 d-flex gap-2">
            <button className="btn btn-primary flex-fill">Terapkan</button>
            <button type="button" className="btn btn-light" onClick={() => { const e = { dateFrom: '', dateTo: '' }; setRange(e); setApplied(e); }}>Reset</button>
          </div>
        </div>
      </form>

      <div className="row g-3 mb-3">
        <div className="col-6 col-md-4 col-xl"><div className="card h-100"><div className="card-body"><div className="stat-value">{sum.byStatus.total}</div><div className="text-muted small">Total surat</div></div></div></div>
        {KEYS.map((k) => (
          <div className="col-6 col-md-4 col-xl" key={k}><div className="card h-100"><div className="card-body"><div className="stat-value">{sum.byStatus[k]}</div><div className="text-muted small">{STATUS[k]}</div></div></div></div>
        ))}
      </div>

      <Breakdown title="Per Organisasi" rows={sum.byOrganization} />
      <Breakdown title="Per Jenis Surat" rows={sum.byCategory} />

      <div className="card">
        <div className="card-header">Log Aktivitas Sistem</div>
        <div className="table-responsive">
          <table className="table mb-0 align-middle">
            <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Detail</th></tr></thead>
            <tbody>
              {logs.items.map((l) => (
                <tr key={l.id}>
                  <td className="text-nowrap">{fmtDateTime(l.createdAt)}</td>
                  <td>{l.user?.name || '-'}</td>
                  <td><code>{l.action}</code></td>
                  <td className="small text-muted">{l.detail || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Pagination page={page} totalPages={logs.totalPages} onChange={setPage} />
    </>
  );
}
