import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, Search, X } from 'lucide-react';
import api, { errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Loading from '../components/Loading.jsx';
import Pagination from '../components/Pagination.jsx';
import SubmissionTable from '../components/SubmissionTable.jsx';
import { STATUS } from '../utils/format.js';

const EMPTY = { q: '', status: '', categoryId: '', organizationId: '', activityId: '', dateFrom: '', dateTo: '' };

export default function SubmissionList({ archive = false }) {
  const { isWaka } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [cats, setCats] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [acts, setActs] = useState([]);

  useEffect(() => {
    api.get('/categories').then((r) => setCats(r.data.items)).catch(() => {});
    api.get('/activities', { params: { periode: 'SEMUA' } }).then((r) => setActs(r.data.items || [])).catch(() => {});
    if (isWaka) api.get('/organizations').then((r) => setOrgs(r.data.items)).catch(() => {});
  }, [isWaka]);

  useEffect(() => {
    setLoading(true);
    const params = { ...applied, page, limit: 10 };
    Object.keys(params).forEach((k) => params[k] === '' && delete params[k]);
    if (archive) params.arsip = 1;
    api
      .get('/submissions', { params })
      .then((r) => setData(r.data))
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  }, [applied, page, archive]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const search = (e) => {
    e.preventDefault();
    setPage(1);
    setApplied(form);
  };
  const reset = () => {
    setForm(EMPTY);
    setApplied(EMPTY);
    setPage(1);
  };
  const statusOptions = archive ? ['DISETUJUI', 'DITOLAK'] : Object.keys(STATUS);

  const title = archive ? 'Arsip Digital' : isWaka ? 'Pengajuan Surat' : 'Riwayat Pengajuan';

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div>
          <h1 className="page-title mb-0">{title}</h1>
          <small className="text-muted">
            {archive ? 'Surat yang telah disetujui atau ditolak beserta dokumennya.' : `${data.total} pengajuan ditemukan`}
          </small>
        </div>
        {!isWaka && (
          <Link to="/pengajuan/baru" className="btn btn-primary">
            <FilePlus2 size={18} className="me-2" />
            Ajukan Surat
          </Link>
        )}
      </div>

      <div className="card mb-3">
        <form className="card-body row g-2" onSubmit={search}>
          <div className="col-12 col-md-4">
            <input className="form-control" placeholder="Cari nomor, perihal, atau tujuan..." value={form.q} onChange={set('q')} />
          </div>
          {isWaka && (
            <div className="col-6 col-md-4">
              <select className="form-select" value={form.organizationId} onChange={set('organizationId')}>
                <option value="">Semua organisasi</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>{o.shortName || o.name}</option>
                ))}
              </select>
            </div>
          )}
          <div className="col-6 col-md-4">
            <select className="form-select" value={form.categoryId} onChange={set('categoryId')}>
              <option value="">Semua jenis surat</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-4">
            <select className="form-select" value={form.activityId} onChange={set('activityId')}>
              <option value="">Semua kegiatan</option>
              {acts.map((a) => (
                <option key={a.id} value={a.id}>{a.title}</option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <select className="form-select" value={form.status} onChange={set('status')}>
              <option value="">Semua status</option>
              {statusOptions.map((s) => (
                <option key={s} value={s}>{STATUS[s]}</option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <input type="date" className="form-control" value={form.dateFrom} onChange={set('dateFrom')} title="Diajukan dari tanggal" />
          </div>
          <div className="col-6 col-md-3">
            <input type="date" className="form-control" value={form.dateTo} onChange={set('dateTo')} title="Diajukan sampai tanggal" />
          </div>
          <div className="col-6 col-md-3 d-flex gap-2">
            <button className="btn btn-primary flex-fill"><Search size={16} className="me-1" />Cari</button>
            <button type="button" className="btn btn-light" onClick={reset} aria-label="Reset filter"><X size={16} /></button>
          </div>
        </form>
      </div>

      <div className="card">
        {loading ? <Loading /> : <SubmissionTable items={data.items} showOrg={isWaka} />}
      </div>
      <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
    </>
  );
}
