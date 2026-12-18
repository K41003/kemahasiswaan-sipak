import { useCallback, useEffect, useState } from 'react';
import { Check, Download, Plus, Send, Trash2, Users, X } from 'lucide-react';
import api, { errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { fmtDateTime, MAX_FILE_MB, validateFile } from '../utils/format.js';

const emptyRow = () => ({ name: '', prodi: '', nirm: '' });

export default function Kepengurusan() {
  const { user } = useAuth();
  const toast = useToast();
  const isWaka = user?.role === 'WAKA3';

  const [items, setItems] = useState([]);
  const [periode, setPeriode] = useState('');
  const [rows, setRows] = useState([emptyRow()]);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.get('/kepengurusan')
      .then((r) => setItems(r.data.items || []))
      .catch((e) => toast.error(errMsg(e)));
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const updateRow = (idx, key, val) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));
  };

  const addRow = () => setRows((prev) => [...prev, emptyRow()]);
  const removeRow = (idx) => setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const submit = async (e) => {
    e.preventDefault();
    if (!periode.trim()) return toast.error('Periode baru wajib diisi.');
    for (const r of rows) {
      if (!r.name.trim() || !r.prodi.trim() || !r.nirm.trim()) {
        return toast.error('Setiap anggota BPH wajib memiliki Nama, Prodi, dan NIRM.');
      }
    }
    const fe = validateFile(file);
    if (fe) return toast.error(fe);

    const fd = new FormData();
    fd.append('periode', periode.trim());
    fd.append('members', JSON.stringify(rows));
    fd.append('file', file);

    setBusy(true);
    try {
      const { data } = await api.post('/kepengurusan', fd);
      toast.success(data.message);
      setPeriode('');
      setRows([emptyRow()]);
      setFile(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const downloadFile = async (item) => {
    try {
      const res = await api.get(`/kepengurusan/${item.id}/berita-acara`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = item.beritaAcaraName || 'berita-acara.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const downloadSK = async (item) => {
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
  };

  const handleStatus = async (item, status) => {
    try {
      const { data } = await api.patch(`/kepengurusan/${item.id}/status`, { status });
      toast.success(data.message);
      load();
      if (status === 'DISETUJUI') {
        await downloadSK(item);
      }
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const badge = (s) => {
    if (s === 'DISETUJUI') return <span className="badge bg-success">Disetujui</span>;
    if (s === 'DITOLAK') return <span className="badge bg-danger">Ditolak</span>;
    return <span className="badge bg-warning text-dark">Menunggu</span>;
  };

  return (
    <>
      <h1 className="page-title mb-1">Kepengurusan</h1>
      <p className="text-muted mb-4">
        {isWaka
          ? 'Daftar pengajuan BPH baru dan berita acara serah terima dari organisasi mahasiswa.'
          : 'Ajukan daftar BPH baru beserta berita acara saat pergantian kepengurusan.'}
      </p>

      {!isWaka && (
        <div className="card mb-4">
          <div className="card-header fw-semibold d-flex align-items-center gap-2">
            <Users size={18} /> Ajukan BPH Baru
          </div>
          <form className="card-body d-flex flex-column gap-3" onSubmit={submit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold">Organisasi</label>
                <input className="form-control" value={user?.organization?.name || ''} disabled />
              </div>
              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Periode Baru <span className="text-danger">*</span>
                </label>
                <input
                  className="form-control"
                  placeholder="Contoh: 2027/2028"
                  value={periode}
                  onChange={(e) => setPeriode(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <label className="form-label fw-semibold mb-0">
                  Daftar Anggota BPH Baru <span className="text-danger">*</span>
                </label>
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={addRow}>
                  <Plus size={14} className="me-1" /> Tambah Anggota
                </button>
              </div>
              <div className="d-flex flex-column gap-2">
                {rows.map((r, idx) => (
                  <div className="row g-2 align-items-center" key={idx}>
                    <div className="col-md-4">
                      <input
                        className="form-control"
                        placeholder="Nama Lengkap"
                        value={r.name}
                        onChange={(e) => updateRow(idx, 'name', e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <input
                        className="form-control"
                        placeholder="Program Studi (Prodi)"
                        value={r.prodi}
                        onChange={(e) => updateRow(idx, 'prodi', e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        className="form-control"
                        placeholder="NIRM"
                        value={r.nirm}
                        onChange={(e) => updateRow(idx, 'nirm', e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-1 text-end">
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => removeRow(idx)}
                        disabled={rows.length === 1}
                        title="Hapus baris"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="form-label fw-semibold">
                File Berita Acara <span className="text-danger">*</span>
              </label>
              <input
                type="file"
                className="form-control"
                accept=".pdf,.docx"
                onChange={(e) => setFile(e.target.files[0] || null)}
                required
              />
              <div className="form-text">Format PDF atau DOCX, maksimal {MAX_FILE_MB} MB.</div>
            </div>

            <div className="d-flex justify-content-end">
              <button className="btn btn-primary" disabled={busy}>
                {busy ? <span className="spinner-border spinner-border-sm me-2" /> : <Send size={16} className="me-2" />}
                Kirim Pengajuan BPH Baru
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header fw-semibold">Riwayat Pengajuan BPH Baru</div>
        <div className="table-responsive">
          <table className="table table-hover mb-0 align-middle">
            <thead>
              <tr>
                {isWaka && <th>Organisasi</th>}
                <th>Periode</th>
                <th>Anggota BPH Baru</th>
                <th>Berita Acara</th>
                <th>Status</th>
                <th>Tanggal</th>
                {isWaka && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const members = Array.isArray(item.membersJson) ? item.membersJson : [];
                return (
                  <tr key={item.id}>
                    {isWaka && <td className="fw-semibold">{item.organization?.name}</td>}
                    <td>{item.periode}</td>
                    <td>
                      <ul className="mb-0 ps-3 small">
                        {members.map((m, i) => (
                          <li key={i}>
                            <strong>{m.name}</strong> — {m.prodi} ({m.nirm})
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td>
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => downloadFile(item)}>
                        <Download size={14} className="me-1" /> {item.beritaAcaraName}
                      </button>
                    </td>
                    <td>
                      <div className="d-flex flex-column gap-1 align-items-start">
                        {badge(item.status)}
                        {item.status === 'DISETUJUI' && (
                          <button className="btn btn-sm btn-outline-primary" onClick={() => downloadSK(item)}>
                            <Download size={14} className="me-1" /> Unduh SK (PDF)
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="small text-muted">{fmtDateTime(item.createdAt)}</td>
                    {isWaka && (
                      <td>
                        {item.status === 'MENUNGGU' && (
                          <div className="d-flex gap-1">
                            <button className="btn btn-sm btn-success" onClick={() => handleStatus(item, 'DISETUJUI')} title="Setujui">
                              <Check size={14} />
                            </button>
                            <button className="btn btn-sm btn-danger" onClick={() => handleStatus(item, 'DITOLAK')} title="Tolak">
                              <X size={14} />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {items.length === 0 && (
                <tr>
                  <td colSpan={isWaka ? 7 : 5} className="text-center text-muted py-4">
                    Belum ada pengajuan BPH baru.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
