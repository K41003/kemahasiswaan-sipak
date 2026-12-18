import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FilePlus2, Pencil, Plus, Trash2 } from 'lucide-react';
import api, { errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Loading from '../components/Loading.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ActivityFormModal from '../components/ActivityFormModal.jsx';
import { ACTIVITY_STATUS, TASK_STATUS, fmtDate, fmtRange, isOverdue, toDateInput } from '../utils/format.js';

const ROLE_SUGGESTIONS = ['Ketua Panitia', 'Wakil Ketua Panitia', 'Sekretaris', 'Bendahara', 'Koordinator Acara', 'Koordinator Humas', 'Koordinator Dokumentasi', 'Koordinator Konsumsi', 'Anggota'];

function Info({ label, children }) {
  return (
    <div className="mb-2">
      <div className="text-muted small">{label}</div>
      <div className="fw-semibold">{children || '-'}</div>
    </div>
  );
}

export default function ActivityDetail() {
  const { id } = useParams();
  const { isWaka } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [a, setA] = useState(null);
  const [members, setMembers] = useState([]);
  const [editAct, setEditAct] = useState(null);
  const [delAct, setDelAct] = useState(false);
  const [task, setTask] = useState(null);
  const [delTask, setDelTask] = useState(null);
  const [comm, setComm] = useState(null);
  const [delComm, setDelComm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get(`/activities/${id}`).then((r) => setA(r.data.activity)).catch((e) => { toast.error(errMsg(e)); navigate(isWaka ? '/organisasi' : '/kegiatan', { replace: true }); });
  useEffect(() => { load(); }, [id]);

  const loadMembers = async () => {
    try {
      const { data } = await api.get('/roster/members', { params: { status: 'AKTIF', limit: 200 } });
      setMembers(data.items);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  // Menjalankan aksi tulis dengan penanganan error dan muat ulang yang seragam
  const run = async (fn, after) => {
    setBusy(true);
    try {
      const res = await fn();
      toast.success(res.data.message);
      after?.();
      await load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const saveTask = (e) => {
    e.preventDefault();
    const body = { title: task.title, assigneeId: task.assigneeId || null, dueDate: task.dueDate || null, status: task.status };
    run(() => (task.id ? api.put(`/activities/${id}/tasks/${task.id}`, body) : api.post(`/activities/${id}/tasks`, body)), () => setTask(null));
  };

  const quickStatus = (t, status) =>
    run(() => api.put(`/activities/${id}/tasks/${t.id}`, { title: t.title, assigneeId: t.assigneeId || null, dueDate: toDateInput(t.dueDate) || null, status }));

  const saveComm = (e) => {
    e.preventDefault();
    run(() => api.post(`/activities/${id}/committee`, { memberId: Number(comm.memberId), role: comm.role }), () => setComm(null));
  };

  if (!a) return <Loading />;
  const backTo = isWaka ? `/organisasi/${a.organization.id}/kegiatan` : '/kegiatan';
  const takenIds = new Set(a.committee.map((c) => c.member.id));

  return (
    <>
      <Link to={backTo} className="small text-decoration-none d-inline-flex align-items-center mb-1"><ArrowLeft size={14} className="me-1" />Daftar kegiatan</Link>
      <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
        <div>
          <h1 className="page-title mb-1">{a.title}</h1>
          <span className={`badge ${ACTIVITY_STATUS[a.status].cls} me-2`}>{ACTIVITY_STATUS[a.status].label}</span>
          <small className="text-muted">{a.organization.name} · Periode {a.periode}</small>
        </div>
        {!isWaka && (
          <div className="d-flex gap-2">
            <button className="btn btn-outline-primary" onClick={() => setEditAct(a)}><Pencil size={16} className="me-1" />Ubah</button>
            <button className="btn btn-outline-danger" onClick={() => setDelAct(true)}><Trash2 size={16} className="me-1" />Hapus</button>
          </div>
        )}
      </div>

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="card mb-3">
            <div className="card-header fw-semibold d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span>Status & Realisasi Proker</span>
              {!isWaka && (
                <div className="btn-group btn-group-sm" role="group">
                  <button
                    type="button"
                    className={`btn ${a.status === 'RENCANA' || a.status === 'BERJALAN' ? 'btn-primary' : 'btn-outline-primary'}`}
                    onClick={async () => {
                      await api.put(`/activities/${a.id}`, { ...a, status: 'BERJALAN' });
                      load();
                    }}
                  >
                    Rencana / Berjalan
                  </button>
                  <button
                    type="button"
                    className={`btn ${a.status === 'SELESAI' ? 'btn-success' : 'btn-outline-success'}`}
                    onClick={async () => {
                      await api.put(`/activities/${a.id}`, { ...a, status: 'SELESAI' });
                      load();
                    }}
                  >
                    Terlaksana
                  </button>
                  <button
                    type="button"
                    className={`btn ${a.status === 'BATAL' ? 'btn-danger' : 'btn-outline-danger'}`}
                    onClick={async () => {
                      await api.put(`/activities/${a.id}`, { ...a, status: 'BATAL' });
                      load();
                    }}
                  >
                    Batal
                  </button>
                </div>
              )}
            </div>
            <div className="card-body">
              {a.status === 'RENCANA' || a.status === 'BERJALAN' ? (
                <div className="text-muted small">
                  Proker masih dalam tahap perencanaan/pelaksanaan. Jika sudah selesai, klik <strong>Terlaksana</strong> untuk mengunggah LPJ &amp; Dokumentasi, atau klik <strong>Batal</strong> jika tidak terlaksana.
                </div>
              ) : a.status === 'BATAL' ? (
                <div>
                  <p className="text-muted small mb-2">
                    Proker ini berstatus <strong>Batal</strong>. Berikan keterangan alasan pembatalan proker.
                  </p>
                  {isWaka ? (
                    <div className="p-3 bg-light rounded">{a.cancelReason || 'Belum ada keterangan pembatalan.'}</div>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const reason = e.target.cancelReason.value.trim();
                        if (!reason) return toast.error('Keterangan pembatalan wajib diisi.');
                        try {
                          const { data } = await api.patch(`/activities/${a.id}/cancel-reason`, { cancelReason: reason });
                          toast.success(data.message);
                          load();
                        } catch (err) {
                          toast.error(errMsg(err));
                        }
                      }}
                    >
                      <textarea
                        name="cancelReason"
                        className="form-control mb-2"
                        rows="3"
                        defaultValue={a.cancelReason || ''}
                        placeholder="Tuliskan alasan mengapa proker tidak terlaksana / batal..."
                        required
                      />
                      <button className="btn btn-sm btn-primary">Simpan Keterangan Batal</button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="row g-3">
                  <div className="col-md-6">
                    <div className="border rounded p-3 h-100">
                      <div className="fw-semibold mb-1">1. Laporan Pertanggungjawaban (LPJ)</div>
                      {a.lpjName ? (
                        <div className="mb-2">
                          <a
                            href={`${api.defaults.baseURL || '/api'}/activities/${a.id}/download/lpj`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm btn-outline-success"
                          >
                            Unduh LPJ: {a.lpjName}
                          </a>
                        </div>
                      ) : (
                        <div className="text-muted small mb-2">Belum ada file LPJ yang diunggah.</div>
                      )}
                      {!isWaka && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const file = e.target.lpjFile.files[0];
                            if (!file) return toast.error('Pilih file LPJ terlebih dahulu.');
                            const fd = new FormData();
                            fd.append('file', file);
                            try {
                              const { data } = await api.post(`/activities/${a.id}/lpj`, fd);
                              toast.success(data.message);
                              load();
                            } catch (err) {
                              toast.error(errMsg(err));
                            }
                          }}
                        >
                          <input type="file" name="lpjFile" className="form-control form-control-sm mb-2" accept=".pdf,.doc,.docx" />
                          <button className="btn btn-sm btn-primary">Simpan LPJ</button>
                        </form>
                      )}
                    </div>
                  </div>

                  <div className="col-md-6">
                    <div className="border rounded p-3 h-100">
                      <div className="fw-semibold mb-1">2. Dokumentasi Kegiatan</div>
                      {a.documentationName ? (
                        <div className="mb-2">
                          <a
                            href={`${api.defaults.baseURL || '/api'}/activities/${a.id}/download/documentation`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm btn-outline-success"
                          >
                            Unduh Dokumentasi: {a.documentationName}
                          </a>
                        </div>
                      ) : (
                        <div className="text-muted small mb-2">Belum ada file dokumentasi yang diunggah.</div>
                      )}
                      {!isWaka && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const file = e.target.docFile.files[0];
                            if (!file) return toast.error('Pilih file dokumentasi terlebih dahulu.');
                            const fd = new FormData();
                            fd.append('file', file);
                            try {
                              const { data } = await api.post(`/activities/${a.id}/documentation`, fd);
                              toast.success(data.message);
                              load();
                            } catch (err) {
                              toast.error(errMsg(err));
                            }
                          }}
                        >
                          <input type="file" name="docFile" className="form-control form-control-sm mb-2" accept=".pdf,.zip,.jpg,.jpeg,.png" />
                          <button className="btn btn-sm btn-primary">Simpan Dokumentasi</button>
                        </form>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card mb-3">
            <div className="card-header">Informasi</div>
            <div className="card-body">
              <Info label="Waktu">{fmtRange(a.startDate, a.endDate)}</Info>
              <Info label="Lokasi">{a.location}</Info>
              <Info label="Divisi">{a.division?.name}</Info>
              <Info label="Penanggung jawab">{a.picMember?.name}</Info>
              {a.description && <Info label="Deskripsi"><span className="fw-normal" style={{ whiteSpace: 'pre-wrap' }}>{a.description}</span></Info>}
            </div>
          </div>

          <div className="card mb-3">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Panitia ({a.committee.length})</span>
              {!isWaka && <button className="btn btn-sm btn-outline-primary" onClick={() => { loadMembers(); setComm({ memberId: '', role: '' }); }}><Plus size={16} /></button>}
            </div>
            <ul className="list-group list-group-flush">
              {a.committee.length === 0 && <li className="list-group-item text-muted small">Belum ada panitia.</li>}
              {a.committee.map((c) => (
                <li className="list-group-item d-flex justify-content-between align-items-center" key={c.id}>
                  <div><div className="fw-semibold">{c.member.name}</div><small className="text-muted">{c.role}</small></div>
                  {!isWaka && <button className="btn btn-sm btn-outline-danger" onClick={() => setDelComm(c)} aria-label="Hapus panitia"><Trash2 size={14} /></button>}
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Surat terkait ({a.submissions.length})</span>
              {!isWaka && <Link className="btn btn-sm btn-outline-primary" to={`/pengajuan/baru?kegiatan=${a.id}`}><FilePlus2 size={16} className="me-1" />Ajukan</Link>}
            </div>
            <ul className="list-group list-group-flush">
              {a.submissions.length === 0 && <li className="list-group-item text-muted small">Belum ada surat yang ditautkan ke kegiatan ini.</li>}
              {a.submissions.map((s) => (
                <li className="list-group-item" key={s.id}>
                  <Link to={`/pengajuan/${s.id}`} className="fw-semibold text-decoration-none">{s.subject}</Link>
                  <div className="small text-muted mb-1">{s.category.name} · {s.letterNumber}</div>
                  <StatusBadge status={s.status} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <ActivityFormModal activity={editAct} onClose={() => setEditAct(null)} onSaved={() => { setEditAct(null); load(); }} />

      <Modal show={!!task} title={task?.id ? 'Ubah Tugas' : 'Tambah Tugas'} onClose={() => !busy && setTask(null)}
        footer={<><button className="btn btn-light" onClick={() => setTask(null)} disabled={busy}>Batal</button><button className="btn btn-primary" form="taskForm" disabled={busy}>Simpan</button></>}>
        {task && (
          <form id="taskForm" onSubmit={saveTask} className="row g-3">
            <div className="col-12"><label className="form-label fw-semibold">Nama tugas <span className="text-danger">*</span></label><input className="form-control" required maxLength={200} value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} /></div>
            <div className="col-12"><label className="form-label fw-semibold">Pelaksana</label>
              <select className="form-select" value={task.assigneeId} onChange={(e) => setTask({ ...task, assigneeId: e.target.value })}>
                <option value="">Belum ditentukan</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="col-md-6"><label className="form-label fw-semibold">Tenggat</label><input type="date" className="form-control" value={task.dueDate} onChange={(e) => setTask({ ...task, dueDate: e.target.value })} /></div>
            <div className="col-md-6"><label className="form-label fw-semibold">Status</label>
              <select className="form-select" value={task.status} onChange={(e) => setTask({ ...task, status: e.target.value })}>{Object.entries(TASK_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
            </div>
          </form>
        )}
      </Modal>

      <Modal show={!!comm} title="Tambah Panitia" onClose={() => !busy && setComm(null)}
        footer={<><button className="btn btn-light" onClick={() => setComm(null)} disabled={busy}>Batal</button><button className="btn btn-primary" form="commForm" disabled={busy}>Tambah</button></>}>
        {comm && (
          <form id="commForm" onSubmit={saveComm}>
            <div className="mb-3"><label className="form-label fw-semibold">Anggota <span className="text-danger">*</span></label>
              <select className="form-select" required value={comm.memberId} onChange={(e) => setComm({ ...comm, memberId: e.target.value })}>
                <option value="">Pilih anggota aktif...</option>{members.filter((m) => !takenIds.has(m.id)).map((m) => <option key={m.id} value={m.id}>{m.name} ({m.nim})</option>)}
              </select>
            </div>
            <div><label className="form-label fw-semibold">Peran <span className="text-danger">*</span></label>
              <input className="form-control" required list="roleList" maxLength={100} placeholder="Contoh: Ketua Panitia" value={comm.role} onChange={(e) => setComm({ ...comm, role: e.target.value })} />
              <datalist id="roleList">{ROLE_SUGGESTIONS.map((r) => <option key={r} value={r} />)}</datalist>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal show={delAct} title="Hapus Kegiatan" message={`Hapus kegiatan "${a.title}" beserta seluruh tugas dan data panitianya? Tindakan ini tidak dapat dibatalkan.`}
        confirmText="Ya, hapus" variant="danger" loading={busy} onConfirm={async () => {
          setBusy(true);
          try { const { data } = await api.delete(`/activities/${id}`); toast.success(data.message); navigate('/kegiatan', { replace: true }); }
          catch (err) { toast.error(errMsg(err)); setDelAct(false); }
          finally { setBusy(false); }
        }} onCancel={() => setDelAct(false)} />
      <ConfirmModal show={!!delTask} title="Hapus Tugas" message={`Hapus tugas "${delTask?.title}"?`} confirmText="Ya, hapus" variant="danger" loading={busy}
        onConfirm={() => run(() => api.delete(`/activities/${id}/tasks/${delTask.id}`), () => setDelTask(null))} onCancel={() => setDelTask(null)} />
      <ConfirmModal show={!!delComm} title="Hapus Panitia" message={`Keluarkan ${delComm?.member.name} dari kepanitiaan?`} confirmText="Ya, keluarkan" variant="danger" loading={busy}
        onConfirm={() => run(() => api.delete(`/activities/${id}/committee/${delComm.id}`), () => setDelComm(null))} onCancel={() => setDelComm(null)} />
    </>
  );
}
