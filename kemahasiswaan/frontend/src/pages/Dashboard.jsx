import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, Clock, FileText, Hourglass, RotateCcw, XCircle } from 'lucide-react';
import api, { errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Loading from '../components/Loading.jsx';
import StatCard from '../components/StatCard.jsx';
import BarChart from '../components/BarChart.jsx';
import SubmissionTable from '../components/SubmissionTable.jsx';
import { fmtDateTime } from '../utils/format.js';

export default function Dashboard() {
  const { isWaka, user } = useAuth();
  const toast = useToast();
  const [d, setD] = useState(null);
  const [bphList, setBphList] = useState([]);

  useEffect(() => {
    api.get('/dashboard').then((r) => setD(r.data)).catch((e) => toast.error(errMsg(e)));
    if (isWaka) {
      api.get('/kepengurusan').then((r) => setBphList(r.data.items || [])).catch(() => {});
    }
  }, [isWaka]);

  if (!d) return <Loading />;
  const c = d.counts;

  return (
    <>
      <h1 className="page-title mb-1">Dashboard</h1>
      <p className="text-muted mb-4">{isWaka ? 'Ringkasan pelayanan administrasi organisasi kemahasiswaan.' : d.organization?.name}</p>

      <div className="row g-3 mb-4">
        {isWaka && (
          <div className="col-6 col-lg-3">
            <StatCard icon={Building2} label="Organisasi Terdaftar" value={d.totalOrganizations} />
          </div>
        )}
        <div className="col-6 col-lg-3">
          <StatCard icon={FileText} label={isWaka ? 'Total Surat Diajukan' : 'Total Pengajuan'} value={c.total} />
        </div>
        <div className="col-6 col-lg-3">
          <StatCard icon={Hourglass} label="Menunggu Pemeriksaan" value={c.MENUNGGU_PEMERIKSAAN} color="#7a5b00" bg="#fff3cd" />
        </div>
        <div className="col-6 col-lg-3">
          <StatCard icon={Clock} label="Sedang Diproses" value={c.SEDANG_DIPERIKSA} color="#055160" bg="#cff4fc" />
        </div>
        <div className="col-6 col-lg-3">
          <StatCard icon={RotateCcw} label="Memerlukan Revisi" value={c.MEMERLUKAN_REVISI} color="#a24b00" bg="#ffe5d0" />
        </div>
        <div className="col-6 col-lg-3">
          <StatCard icon={CheckCircle2} label="Disetujui" value={c.DISETUJUI} color="#0a3622" bg="#d1e7dd" />
        </div>
        <div className="col-6 col-lg-3">
          <StatCard icon={XCircle} label="Ditolak" value={c.DITOLAK} color="#58151c" bg="#f8d7da" />
        </div>
      </div>

      {isWaka && (
        <div className="card mb-4">
          <div className="card-header">Pengajuan Surat 12 Bulan Terakhir</div>
          <div className="card-body">
            <BarChart data={d.chart} />
          </div>
        </div>
      )}

      <div className="row g-3">
        <div className={isWaka ? 'col-12' : 'col-lg-8'}>
          <div className="card h-100">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>{isWaka ? 'Pengajuan Terbaru' : 'Riwayat Pengajuan Terbaru'}</span>
              <Link to="/pengajuan" className="btn btn-sm btn-outline-primary">Lihat semua</Link>
            </div>
            <SubmissionTable items={d.recent} showOrg={isWaka} />
          </div>
        </div>
        {!isWaka && (
          <div className="col-lg-4">
            <div className="card h-100">
              <div className="card-header">Informasi &amp; Notifikasi</div>
              <div className="list-group list-group-flush">
                {d.notifications.length === 0 && <div className="p-3 text-muted small">Belum ada notifikasi.</div>}
                {d.notifications.map((n) => (
                  <Link key={n.id} to={n.link || '/notifikasi'} className={`list-group-item list-group-item-action ${n.isRead ? '' : 'fw-semibold'}`}>
                    <div className="small">{n.title}</div>
                    <div className="small text-muted fw-normal">{n.message}</div>
                    <div className="small text-muted fw-normal">{fmtDateTime(n.createdAt)}</div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
      {isWaka && (
        <div className="card mt-3">
          <div className="card-header bg-white d-flex justify-content-between align-items-center">
            <h6 className="mb-0 fw-semibold">Pengajuan BPH Baru (Pergantian Kepengurusan)</h6>
            <Link to="/pengurus-ormawa" className="btn btn-sm btn-outline-primary">Kelola</Link>
          </div>
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead>
                <tr>
                  <th>Organisasi</th>
                  <th>Periode Baru</th>
                  <th>Jumlah Anggota</th>
                  <th>Status</th>
                  <th>Tanggal</th>
                </tr>
              </thead>
              <tbody>
                {bphList.slice(0, 5).map((item) => (
                  <tr key={item.id}>
                    <td className="fw-semibold">{item.organization?.name}</td>
                    <td>{item.periode}</td>
                    <td>{Array.isArray(item.membersJson) ? item.membersJson.length : 0} orang</td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <span className={`badge ${item.status === 'DISETUJUI' ? 'bg-success' : item.status === 'DITOLAK' ? 'bg-danger' : 'bg-warning text-dark'}`}>
                          {item.status}
                        </span>
                        {item.status === 'DISETUJUI' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={async () => {
                              try {
                                const res = await api.get(`/kepengurusan/${item.id}/sk`, { responseType: 'blob' });
                                const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = `SK-Kepengurusan-${item.periode}.pdf`;
                                document.body.appendChild(a);
                                a.click();
                                a.remove();
                                window.URL.revokeObjectURL(url);
                              } catch (err) {
                                toast.error(errMsg(err));
                              }
                            }}
                          >
                            Unduh SK (PDF)
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="small text-muted">{fmtDateTime(item.createdAt)}</td>
                  </tr>
                ))}
                {bphList.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-3">Belum ada pengajuan BPH baru.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {!isWaka && user.organization && (
        <p className="text-muted small mt-3 mb-0">Periode kepengurusan {user.organization.periode}</p>
      )}
    </>
  );
}
