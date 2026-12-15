import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, FileText, MapPin, Plus, Search, Users } from 'lucide-react';
import api, { errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Loading from '../components/Loading.jsx';
import ActivityFormModal from '../components/ActivityFormModal.jsx';
import { ACTIVITY_STATUS, fmtRange } from '../utils/format.js';

export default function Activities() {
  const { isWaka } = useAuth();
  const { orgId } = useParams();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [org, setOrg] = useState(null);
  const [periode, setPeriode] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);

  const base = isWaka ? { organizationId: orgId } : {};

  const load = () =>
    api.get('/activities', { params: { ...base, periode: periode || undefined, status: status || undefined, q: q || undefined } })
      .then((r) => setData(r.data)).catch((e) => toast.error(errMsg(e)));

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [periode, status, q, orgId]);

  useEffect(() => {
    if (!isWaka) return;
    api.get('/organizations').then((r) => setOrg(r.data.items.find((o) => String(o.id) === String(orgId)) || false)).catch((e) => toast.error(errMsg(e)));
  }, [isWaka, orgId]);

  if (isWaka && org === false) return <div className="alert alert-warning">Organisasi tidak ditemukan. <Link to="/organisasi">Kembali</Link></div>;
  if (!data) return <Loading />;

  const shownPeriode = periode || data.periode;

  return (
    <>
      <div className="d-flex justify-content-between align-items-end mb-3 flex-wrap gap-2">
        <div>
          {isWaka && <Link to="/organisasi" className="small text-decoration-none d-inline-flex align-items-center mb-1"><ArrowLeft size={14} className="me-1" />Daftar organisasi</Link>}
          <h1 className="page-title mb-0">{isWaka && org ? `Program Kerja - ${org.shortName || org.name}` : 'Program Kerja & Kegiatan'}</h1>
          <small className="text-muted">{isWaka ? 'Tampilan hanya-baca.' : 'Rencanakan kegiatan, bentuk panitia, dan pantau progres tugas.'}</small>
        </div>
        {!isWaka && <button className="btn btn-primary" onClick={() => setEdit({})}><Plus size={18} className="me-1" />Tambah Kegiatan</button>}
      </div>

      <div className="d-flex flex-wrap gap-2 mb-3">
        <select className="form-select" style={{ maxWidth: 200 }} value={shownPeriode} onChange={(e) => setPeriode(e.target.value)} aria-label="Periode">
          {data.periods.map((p) => <option key={p} value={p}>{p}{p === data.currentPeriode ? ' (berjalan)' : ''}</option>)}
          <option value="SEMUA">Semua periode</option>
        </select>
        <select className="form-select" style={{ maxWidth: 180 }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">Semua status</option>
          {Object.entries(ACTIVITY_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <div className="input-group" style={{ maxWidth: 280 }}>
          <span className="input-group-text"><Search size={16} /></span>
          <input className="form-control" placeholder="Cari nama kegiatan" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {data.items.length === 0 ? (
        <div className="card"><div className="card-body text-center text-muted py-5">
          {q || status ? 'Tidak ada kegiatan yang cocok.' : `Belum ada kegiatan pada periode ${shownPeriode}.`}
          {!isWaka && !q && !status && <div className="mt-2">Klik <strong>Tambah Kegiatan</strong> untuk menyusun program kerja pertama.</div>}
        </div></div>
      ) : (
        <div className="row g-3">
          {data.items.map((a) => (
            <div className="col-md-6 col-xl-4" key={a.id}>
              <Link to={`/kegiatan/${a.id}`} className="card h-100 text-decoration-none text-body">
                <div className="card-body d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <h2 className="h6 fw-bold mb-0">{a.title}</h2>
                    <span className={`badge ${ACTIVITY_STATUS[a.status].cls}`}>{ACTIVITY_STATUS[a.status].label}</span>
                  </div>
                  <div className="small text-muted mb-1"><CalendarDays size={14} className="me-1" />{fmtRange(a.startDate, a.endDate)}</div>
                  {a.location && <div className="small text-muted mb-1"><MapPin size={14} className="me-1" />{a.location}</div>}
                  <div className="small mb-3">
                    {a.division ? `Divisi ${a.division.name}` : 'Tanpa divisi'}{a.picMember ? ` · PJ: ${a.picMember.name}` : ''}
                  </div>
                  <div className="mt-auto">
                    <div className="d-flex justify-content-between small mb-1">
                      <span>{a.progress.total ? `${a.progress.done} dari ${a.progress.total} tugas selesai` : 'Belum ada tugas'}</span>
                      <span className="fw-semibold">{a.progress.percent}%</span>
                    </div>
                    <div className="progress" style={{ height: 6 }} role="progressbar" aria-valuenow={a.progress.percent} aria-valuemin="0" aria-valuemax="100">
                      <div className="progress-bar" style={{ width: `${a.progress.percent}%` }} />
                    </div>
                    <div className="small text-muted mt-2">
                      <Users size={14} className="me-1" />{a._count.committee} panitia
                      <FileText size={14} className="ms-3 me-1" />{a._count.submissions} surat
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}

      <ActivityFormModal activity={edit} periode={shownPeriode} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />
    </>
  );
}
