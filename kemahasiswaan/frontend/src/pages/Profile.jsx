import { useState } from 'react';
import api, { errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Profile() {
  const { user, setUser, isWaka } = useAuth();
  const toast = useToast();
  const [p, setP] = useState({ name: user.name, email: user.email });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.put('/auth/profile', p);
      setUser(data.user);
      toast.success(data.message);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return toast.error('Konfirmasi password baru tidak sama.');
    setBusy(true);
    try {
      const { data } = await api.put('/auth/password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success(data.message);
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="page-title mb-4">Profil Pengguna</h1>
      <div className="row g-3">
        <div className="col-lg-6">
          <form className="card" onSubmit={saveProfile}>
            <div className="card-header">Data Akun</div>
            <div className="card-body">
              <div className="mb-3"><label className="form-label fw-semibold">Peran</label><input className="form-control" disabled value={isWaka ? 'Waka III Bidang Kemahasiswaan' : `Ketua BPH - ${user.organization?.name}`} /></div>
              <div className="mb-3"><label className="form-label fw-semibold">Nama</label><input className="form-control" required maxLength={150} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></div>
              <div className="mb-3"><label className="form-label fw-semibold">Email</label><input type="email" className="form-control" required value={p.email} onChange={(e) => setP({ ...p, email: e.target.value })} /></div>
              <button className="btn btn-primary" disabled={busy}>Simpan Profil</button>
            </div>
          </form>
        </div>
        <div className="col-lg-6">
          <form className="card" onSubmit={savePassword}>
            <div className="card-header">Ubah Password</div>
            <div className="card-body">
              <div className="mb-3"><label className="form-label fw-semibold">Password saat ini</label><input type="password" className="form-control" required autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></div>
              <div className="mb-3"><label className="form-label fw-semibold">Password baru</label><input type="password" className="form-control" required minLength={8} autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></div>
              <div className="mb-3"><label className="form-label fw-semibold">Konfirmasi password baru</label><input type="password" className="form-control" required minLength={8} autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></div>
              <button className="btn btn-primary" disabled={busy}>Ubah Password</button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
