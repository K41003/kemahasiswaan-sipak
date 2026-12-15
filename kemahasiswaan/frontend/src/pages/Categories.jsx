import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api, { errMsg } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import Loading from '../components/Loading.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

export default function Categories() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/categories').then((r) => setItems(r.data.items)).catch((e) => toast.error(errMsg(e)));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { name: edit.name, description: edit.description };
      const { data } = edit.id ? await api.put(`/categories/${edit.id}`, body) : await api.post('/categories', body);
      toast.success(data.message);
      setEdit(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const { data } = await api.delete(`/categories/${del.id}`);
      toast.success(data.message);
      setDel(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
      setDel(null);
    } finally {
      setBusy(false);
    }
  };

  if (!items) return <Loading />;

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div>
          <h1 className="page-title mb-0">Jenis Surat</h1>
          <small className="text-muted">Kategori yang dapat dipilih Ketua BPH saat mengajukan surat.</small>
        </div>
        <button className="btn btn-primary" onClick={() => setEdit({ name: '', description: '' })}><Plus size={18} className="me-1" />Tambah Jenis Surat</button>
      </div>
      <div className="card">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead><tr><th>Nama</th><th>Deskripsi</th><th>Dipakai</th><th /></tr></thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td className="fw-semibold">{c.name}</td>
                  <td>{c.description || '-'}</td>
                  <td>{c._count.submissions}</td>
                  <td className="text-end text-nowrap">
                    <button className="btn btn-sm btn-outline-primary me-1" onClick={() => setEdit({ ...c })}><Pencil size={15} /></button>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => setDel(c)}><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal show={!!edit} title={edit?.id ? 'Ubah Jenis Surat' : 'Tambah Jenis Surat'} onClose={() => !busy && setEdit(null)}
        footer={<><button className="btn btn-light" onClick={() => setEdit(null)} disabled={busy}>Batal</button><button className="btn btn-primary" form="catForm" disabled={busy}>Simpan</button></>}>
        {edit && (
          <form id="catForm" onSubmit={save}>
            <div className="mb-3"><label className="form-label fw-semibold">Nama *</label><input className="form-control" required maxLength={100} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
            <div><label className="form-label fw-semibold">Deskripsi</label><input className="form-control" maxLength={255} value={edit.description || ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></div>
          </form>
        )}
      </Modal>

      <ConfirmModal show={!!del} title="Hapus Jenis Surat" message={`Hapus jenis surat "${del?.name}"?`} confirmText="Ya, hapus" variant="danger" loading={busy} onConfirm={remove} onCancel={() => setDel(null)} />
    </>
  );
}
