import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import Modal from './Modal.jsx';
import { ACTIVITY_STATUS, toDateInput } from '../utils/format.js';

const EMPTY = { title: '', description: '', divisionId: '', picMemberId: '', startDate: '', endDate: '', location: '', status: 'RENCANA' };

// Form tambah/ubah kegiatan. `activity` = null untuk menutup, {} atau data kegiatan untuk membuka.
export default function ActivityFormModal({ activity, periode, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(EMPTY);
  const [divisions, setDivisions] = useState([]);
  const [members, setMembers] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!activity) return;
    setF({
      ...EMPTY,
      ...activity,
      description: activity.description || '',
      divisionId: activity.divisionId || '',
      picMemberId: activity.picMemberId || '',
      startDate: toDateInput(activity.startDate),
      endDate: toDateInput(activity.endDate),
      location: activity.location || '',
    });
    Promise.all([api.get('/roster/divisions'), api.get('/roster/members', { params: { status: 'AKTIF', limit: 200 } })])
      .then(([d, m]) => { setDivisions(d.data.items); setMembers(m.data.items); })
      .catch((e) => toast.error(errMsg(e)));
  }, [activity]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        title: f.title, description: f.description, location: f.location, status: f.status,
        divisionId: f.divisionId || null, picMemberId: f.picMemberId || null,
        startDate: f.startDate || null, endDate: f.endDate || null,
      };
      if (!activity.id && periode && periode !== 'SEMUA') body.periode = periode;
      const { data } = activity.id ? await api.put(`/activities/${activity.id}`, body) : await api.post('/activities', body);
      toast.success(data.message);
      onSaved(data.activity);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal show={!!activity} size="lg" title={activity?.id ? 'Ubah Kegiatan' : 'Tambah Kegiatan'} onClose={() => !busy && onClose()}
      footer={<>
        <button className="btn btn-light" onClick={onClose} disabled={busy}>Batal</button>
        <button className="btn btn-primary" form="activityForm" disabled={busy}>{busy && <span className="spinner-border spinner-border-sm me-2" />}Simpan</button>
      </>}>
      {activity && (
        <form id="activityForm" onSubmit={save} className="row g-3">
          <div className="col-12"><label className="form-label fw-semibold">Nama kegiatan <span className="text-danger">*</span></label><input className="form-control" required maxLength={200} value={f.title} onChange={set('title')} /></div>
          <div className="col-12"><label className="form-label fw-semibold">Deskripsi</label><textarea className="form-control" rows="3" maxLength={2000} value={f.description} onChange={set('description')} /></div>
          <div className="col-md-6"><label className="form-label fw-semibold">Divisi penanggung jawab</label>
            <select className="form-select" value={f.divisionId} onChange={set('divisionId')}><option value="">Tidak ada</option>{divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          </div>
          <div className="col-md-6"><label className="form-label fw-semibold">Penanggung jawab</label>
            <select className="form-select" value={f.picMemberId} onChange={set('picMemberId')}><option value="">Belum ditentukan</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
          </div>
          <div className="col-md-4"><label className="form-label fw-semibold">Tanggal mulai</label><input type="date" className="form-control" value={f.startDate} onChange={set('startDate')} /></div>
          <div className="col-md-4"><label className="form-label fw-semibold">Tanggal selesai</label><input type="date" className="form-control" min={f.startDate || undefined} value={f.endDate} onChange={set('endDate')} /></div>
          <div className="col-md-4"><label className="form-label fw-semibold">Status</label>
            <select className="form-select" value={f.status} onChange={set('status')}>{Object.entries(ACTIVITY_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          </div>
          <div className="col-12"><label className="form-label fw-semibold">Lokasi</label><input className="form-control" maxLength={200} value={f.location} onChange={set('location')} /></div>
        </form>
      )}
    </Modal>
  );
}
