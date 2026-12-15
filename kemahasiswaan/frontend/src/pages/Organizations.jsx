import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, KeyRound, Pencil, Plus, Users, UsersRound } from 'lucide-react';
import api, { errMsg } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import Loading from '../components/Loading.jsx';
import Modal from '../components/Modal.jsx';

const EMPTY_ORG = { name: '', shortName: '', description: '', periode: '2026/2027', isActive: true, ketuaName: '', ketuaEmail: '', ketuaPassword: '' };

export default function Organizations() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [orgModal, setOrgModal] = useState(null); // { mode, data }
  const [ketuaOrg, setKetuaOrg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/organizations').then((r) => setItems(r.data.items)).catch((e) => toast.error(errMsg(e)));
  useEffect(() => { load(); }, []);

  const saveOrg = async (e) => {
    e.preventDefault();
    const { mode, data } = orgModal;
    setBusy(true);
    try {
      const res = mode === 'create' ? await api.post('/organizations', data) : await api.put(`/organizations/${data.id}`, data);
      toast.success(res.data.message);
      setOrgModal(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const setO = (k) => (e) => setOrgModal({ ...orgModal, data: { ...orgModal.data, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value } });

  if (!items) return <Loading />;

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div>
          <h1 className="page-title mb-0">Organisasi Kemahasiswaan</h1>
          <small className="text-muted">Kelola organisasi dan akun Ketua BPH.</small>
        </div>
        <button className="btn btn-primary" onClick={() => setOrgModal({ mode: 'create', data: { ...EMPTY_ORG } })}>
          <Plus size={18} className="me-1" />Tambah Organisasi
        </button>
      </div>

      <div className="card">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr><th>Organisasi</th><th>Periode</th><th>Ketua BPH Aktif</th><th>Surat</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {items.map((o) => (
                <tr key={o.id}>
                  <td style={{ minWidth: 220 }}>
                    <div className="fw-semibold">{o.name}</div>
                    <small className="text-muted">{o.shortName}</small>
                  </td>
                  <td>{o.periode}</td>
                  <td>{o.ketua ? <><div>{o.ketua.name}</div><small className="text-muted">{o.ketua.email}</small></> : <span className="text-danger small">Belum ada akun</span>}</td>
                  <td>{o._count.submissions}</td>
                  <td><span className={`badge ${o.isActive ? 'text-bg-success' : 'text-bg-secondary'}`}>{o.isActive ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td className="text-end text-nowrap">
                    <button className="btn btn-sm btn-outline-primary me-1" onClick={() => setOrgModal({ mode: 'edit', data: { ...o } })}><Pencil size={15} className="me-1" />Ubah</button>
                    <button className="btn btn-sm btn-outline-primary" onClick={() => setKetuaOrg(o)}><Users size={15} className="me-1" />Akun</button>
                    <Link className="btn btn-sm btn-outline-secondary ms-1" to={`/organisasi/${o.id}/anggota`}><UsersRound size={15} className="me-1" />Anggota</Link>
                    <Link className="btn btn-sm btn-outline-secondary ms-1" to={`/organisasi/${o.id}/kegiatan`}><CalendarCheck size={15} className="me-1" />Kegiatan</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        show={!!orgModal}
        title={orgModal?.mode === 'create' ? 'Tambah Organisasi' : 'Ubah Organisasi'}
        onClose={() => !busy && setOrgModal(null)}
        footer={<>
          <button className="btn btn-light" onClick={() => setOrgModal(null)} disabled={busy}>Batal</button>
          <button className="btn btn-primary" form="orgForm" disabled={busy}>{busy && <span className="spinner-border spinner-border-sm me-2" />}Simpan</button>
        </>}
      >
        {orgModal && (
          <form id="orgForm" onSubmit={saveOrg} className="row g-3">
            <div className="col-12"><label className="form-label fw-semibold">Nama Organisasi *</label><input className="form-control" required maxLength={150} value={orgModal.data.name} onChange={setO('name')} /></div>
            <div className="col-6"><label className="form-label fw-semibold">Singkatan</label><input className="form-control" maxLength={50} value={orgModal.data.shortName || ''} onChange={setO('shortName')} /></div>
            <div className="col-6"><label className="form-label fw-semibold">Periode *</label><input className="form-control" required pattern="\d{4}/\d{4}" placeholder="2026/2027" value={orgModal.data.periode} onChange={setO('periode')} /></div>
            <div className="col-12"><label className="form-label fw-semibold">Deskripsi</label><textarea className="form-control" rows="2" maxLength={1000} value={orgModal.data.description || ''} onChange={setO('description')} /></div>
            {orgModal.mode === 'edit' && (
              <div className="col-12 form-check ms-2">
                <input id="orgActive" type="checkbox" className="form-check-input" checked={!!orgModal.data.isActive} onChange={setO('isActive')} />
                <label htmlFor="orgActive" className="form-check-label">Organisasi aktif (Ketua BPH dapat login)</label>
              </div>
            )}
            {orgModal.mode === 'create' && (
              <>
                <div className="col-12"><hr className="my-1" /><div className="fw-semibold">Akun Ketua BPH (opsional)</div></div>
                <div className="col-12"><input className="form-control" placeholder="Nama Ketua BPH" value={orgModal.data.ketuaName} onChange={setO('ketuaName')} /></div>
                <div className="col-12"><input type="email" className="form-control" placeholder="Email" value={orgModal.data.ketuaEmail} onChange={setO('ketuaEmail')} /></div>
                <div className="col-12"><input type="password" className="form-control" placeholder="Password (min. 8 karakter)" minLength={8} value={orgModal.data.ketuaPassword} onChange={setO('ketuaPassword')} /></div>
              </>
            )}
          </form>
        )}
      </Modal>

      {ketuaOrg && <KetuaModal org={ketuaOrg} onClose={() => setKetuaOrg(null)} onDone={() => { setKetuaOrg(null); load(); }} />}
    </>
  );
}

function KetuaModal({ org, onClose, onDone }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState('');
  const [nu, setNu] = useState({ name: '', email: '', password: '' });

  const run = async (fn, msgFallback) => {
    setBusy(true);
    try {
      const { data } = await fn();
      toast.success(data.message || msgFallback);
      onDone();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal show title={`Akun Ketua BPH - ${org.shortName || org.name}`} onClose={() => !busy && onClose()} footer={<button className="btn btn-light" onClick={onClose}>Tutup</button>}>
      <div className="mb-4">
        <div className="text-muted small">Akun aktif saat ini</div>
        {org.ketua ? (
          <>
            <div className="fw-semibold">{org.ketua.name}</div>
            <div className="small text-muted mb-3">{org.ketua.email}</div>
            <label className="form-label fw-semibold"><KeyRound size={15} className="me-1" />Reset password</label>
            <div className="input-group">
              <input type="password" className="form-control" placeholder="Password baru (min. 8 karakter)" value={reset} onChange={(e) => setReset(e.target.value)} />
              <button className="btn btn-outline-primary" disabled={busy || reset.length < 8} onClick={() => run(() => api.put(`/accounts/${org.ketua.id}`, { password: reset }), 'Password direset.')}>Reset</button>
            </div>
            <button className="btn btn-sm btn-outline-danger mt-3" disabled={busy} onClick={() => run(() => api.put(`/accounts/${org.ketua.id}`, { isActive: false }), 'Akun dinonaktifkan.')}>Nonaktifkan akun ini</button>
          </>
        ) : <div className="text-danger">Belum ada akun Ketua BPH aktif.</div>}
      </div>
      <hr />
      <form onSubmit={(e) => { e.preventDefault(); run(() => api.post(`/organizations/${org.id}/ketua`, nu), 'Akun dibuat.'); }}>
        <div className="fw-semibold mb-1">{org.ketua ? 'Ganti dengan Ketua BPH baru' : 'Buat akun Ketua BPH'}</div>
        {org.ketua && <div className="small text-muted mb-2">Akun aktif sebelumnya akan dinonaktifkan (satu organisasi, satu Ketua BPH aktif).</div>}
        <input className="form-control mb-2" placeholder="Nama" required value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} />
        <input type="email" className="form-control mb-2" placeholder="Email" required value={nu.email} onChange={(e) => setNu({ ...nu, email: e.target.value })} />
        <input type="password" className="form-control mb-3" placeholder="Password (min. 8 karakter)" minLength={8} required value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} />
        <button className="btn btn-primary" disabled={busy}>Simpan Akun Baru</button>
      </form>
    </Modal>
  );
}
