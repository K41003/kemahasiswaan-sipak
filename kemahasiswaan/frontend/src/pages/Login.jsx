import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { errMsg } from '../api/client.js';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <div className="card login-card">
        <div className="card-body p-4 p-md-5">
          <div className="text-center mb-4">
            <GraduationCap size={48} className="text-primary" />
            <h4 className="fw-bold mt-2 mb-1 text-primary">SIPAK Kemahasiswaan</h4>
            <p className="text-muted small mb-0">Sistem Informasi Pelayanan Administrasi Organisasi Kemahasiswaan</p>
          </div>
          {error && <div className="alert alert-danger py-2">{error}</div>}
          <form onSubmit={submit} noValidate>
            <div className="mb-3">
              <label className="form-label fw-semibold">Email</label>
              <input type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus />
            </div>
            <div className="mb-4">
              <label className="form-label fw-semibold">Password</label>
              <div className="input-group">
                <input type={show ? 'text' : 'password'} className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShow(!show)} aria-label="Tampilkan password">
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <button className="btn btn-primary w-100 py-2" disabled={busy || !email || !password}>
              {busy && <span className="spinner-border spinner-border-sm me-2" />}
              Masuk
            </button>
          </form>
          <div className="mt-4 p-3 rounded bg-light small text-muted">
            <div className="fw-semibold mb-1">Akun uji coba (data seed)</div>
            Waka III: waka3@kampus.ac.id / Admin123!
            <br />
            Ketua BPH: ketua.bem@kampus.ac.id / Ketua123!
          </div>
        </div>
      </div>
    </div>
  );
}
