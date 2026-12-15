import { useCallback, useEffect, useState } from 'react';
import { CalendarRange, KeyRound, Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function OrganizationPeriod() {
  const { user } = useAuth();
  const isWaka = user?.role === 'WAKA3';
  const canManageAccounts = isWaka || user?.role === 'KETUA_BPH';

  const [tab, setTab] = useState('periods');
  const [orgs, setOrgs] = useState([]);
  const [orgId, setOrgId] = useState(user?.organizationId || '');

  const [periods, setPeriods] = useState([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [divisions, setDivisions] = useState([]);
  const [members, setMembers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [accounts, setAccounts] = useState([]);

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Forms
  const [periodForm, setPeriodForm] = useState({ name: '', startDate: '', endDate: '', isActive: true });
  const [handoverNotes, setHandoverNotes] = useState('');
  const [deactivateOld, setDeactivateOld] = useState(true);
  const [divForm, setDivForm] = useState({ name: '', description: '' });
  const [memberForm, setMemberForm] = useState({ nim: '', name: '', email: '', phone: '', angkatan: '' });
  const [assignForm, setAssignForm] = useState({ memberId: '', divisionId: '', positionTitle: '', isCore: false });
  const [accForm, setAccForm] = useState({ name: '', email: '', password: '', role: 'SEKRETARIS' });

  const notify = (text, isError = false) => {
    setMsg(isError ? '' : text);
    setErr(isError ? text : '');
  };

  useEffect(() => {
    if (isWaka) {
      api.get('/organizations').then((r) => {
        const list = r.data.organizations || r.data || [];
        setOrgs(list);
        if (!orgId && list.length > 0) setOrgId(list[0].id);
      }).catch(() => {});
    }
  }, [isWaka, orgId]);

  const loadBase = useCallback(async () => {
    if (!orgId) return;
    try {
      const [pRes, mRes] = await Promise.all([
        api.get('/periods', { params: { organizationId: orgId } }),
        api.get('/members', { params: { organizationId: orgId } }),
      ]);
      const pList = pRes.data.periods || [];
      setPeriods(pList);
      setMembers(mRes.data.members || []);
      if (pList.length > 0 && !pList.some((p) => String(p.id) === String(selectedPeriodId))) {
        const active = pList.find((p) => p.isActive) || pList[0];
        setSelectedPeriodId(active.id);
      }
      if (canManageAccounts) {
        const aRes = await api.get('/org-accounts', { params: { organizationId: orgId } });
        setAccounts(aRes.data.accounts || []);
      }
    } catch (e) {
      notify(e.response?.data?.message || 'Gagal memuat data.', true);
    }
  }, [orgId, selectedPeriodId, canManageAccounts]);

  const loadPeriodDetails = useCallback(async () => {
    if (!selectedPeriodId) return;
    try {
      const [dRes, aRes] = await Promise.all([
        api.get('/divisions', { params: { periodId: selectedPeriodId } }),
        api.get('/assignments', { params: { periodId: selectedPeriodId } }),
      ]);
      setDivisions(dRes.data.divisions || []);
      setAssignments(aRes.data.assignments || []);
    } catch {
      // ignore
    }
  }, [selectedPeriodId]);

  useEffect(() => { loadBase(); }, [loadBase]);
  useEffect(() => { loadPeriodDetails(); }, [loadPeriodDetails]);

  const handleCreatePeriod = async (e) => {
    e.preventDefault();
    try {
      await api.post('/periods', { ...periodForm, organizationId: orgId });
      setPeriodForm({ name: '', startDate: '', endDate: '', isActive: false });
      notify('Periode berhasil ditambahkan.');
      loadBase();
    } catch (ex) {
      notify(ex.response?.data?.message || 'Gagal menambah periode.', true);
    }
  };

  const handleHandover = async (id) => {
    try {
      await api.post(`/periods/${id}/handover`, { handoverNotes, deactivateOldAccounts: deactivateOld });
      setHandoverNotes('');
      notify('Serah terima kepengurusan berhasil.');
      loadBase();
    } catch (ex) {
      notify(ex.response?.data?.message || 'Gagal melakukan serah terima.', true);
    }
  };

  const handleCreateDivision = async (e) => {
    e.preventDefault();
    try {
      await api.post('/divisions', { ...divForm, periodId: selectedPeriodId });
      setDivForm({ name: '', description: '' });
      notify('Divisi berhasil ditambahkan.');
      loadPeriodDetails();
    } catch (ex) {
      notify(ex.response?.data?.message || 'Gagal menambah divisi.', true);
    }
  };

  const handleDeleteDivision = async (id) => {
    try {
      await api.delete(`/divisions/${id}`);
      notify('Divisi dihapus.');
      loadPeriodDetails();
    } catch (ex) {
      notify(ex.response?.data?.message || 'Gagal menghapus divisi.', true);
    }
  };

  const handleCreateMember = async (e) => {
    e.preventDefault();
    try {
      await api.post('/members', { ...memberForm, organizationId: orgId });
      setMemberForm({ nim: '', name: '', email: '', phone: '', angkatan: '' });
      notify('Anggota berhasil ditambahkan.');
      loadBase();
    } catch (ex) {
      notify(ex.response?.data?.message || 'Gagal menambah anggota.', true);
    }
  };

  const handleDeleteMember = async (id) => {
    try {
      await api.delete(`/members/${id}`);
      notify('Anggota dihapus.');
      loadBase();
    } catch (ex) {
      notify(ex.response?.data?.message || 'Gagal menghapus anggota.', true);
    }
  };

  const handleUpsertAssignment = async (e) => {
    e.preventDefault();
    try {
      await api.post('/assignments', { ...assignForm, periodId: selectedPeriodId });
      setAssignForm({ memberId: '', divisionId: '', positionTitle: '', isCore: false });
      notify('Pengurus periode berhasil disimpan.');
      loadPeriodDetails();
    } catch (ex) {
      notify(ex.response?.data?.message || 'Gagal menyimpan pengurus.', true);
    }
  };

  const handleDeleteAssignment = async (id) => {
    try {
      await api.delete(`/assignments/${id}`);
      notify('Pengurus dihapus dari periode.');
      loadPeriodDetails();
    } catch (ex) {
      notify(ex.response?.data?.message || 'Gagal menghapus pengurus.', true);
    }
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    try {
      await api.post('/org-accounts', { ...accForm, organizationId: orgId });
      setAccForm({ name: '', email: '', password: '', role: 'SEKRETARIS' });
      notify('Akun pengurus berhasil dibuat.');
      loadBase();
    } catch (ex) {
      notify(ex.response?.data?.message || 'Gagal membuat akun.', true);
    }
  };

  const handleToggleAccount = async (id) => {
    try {
      await api.patch(`/org-accounts/${id}/toggle`);
      notify('Status akun diperbarui.');
      loadBase();
    } catch (ex) {
      notify(ex.response?.data?.message || 'Gagal mengubah status akun.', true);
    }
  };

  return (
    <div className="container-fluid py-3">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="mb-0 fw-bold">Kepengurusan & Anggota</h4>
          <small className="text-muted">Kelola periode, serah terima, divisi, anggota, dan akun pengurus</small>
        </div>
        {isWaka && orgs.length > 0 && (
          <select className="form-select w-auto" value={orgId} onChange={(e) => setOrgId(e.target.value)}>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        )}
      </div>

      {msg && <div className="alert alert-success py-2">{msg}</div>}
      {err && <div className="alert alert-danger py-2">{err}</div>}

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button className={`nav-link ${tab === 'periods' ? 'active' : ''}`} onClick={() => setTab('periods')}>
            <CalendarRange size={16} className="me-1" /> Periode & Serah Terima
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'divisions' ? 'active' : ''}`} onClick={() => setTab('divisions')}>
            Divisi
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'members' ? 'active' : ''}`} onClick={() => setTab('members')}>
            <Users size={16} className="me-1" /> Anggota
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'assignments' ? 'active' : ''}`} onClick={() => setTab('assignments')}>
            Pengurus Periode
          </button>
        </li>
        {canManageAccounts && (
          <li className="nav-item">
            <button className={`nav-link ${tab === 'accounts' ? 'active' : ''}`} onClick={() => setTab('accounts')}>
              <KeyRound size={16} className="me-1" /> Akun Pengurus
            </button>
          </li>
        )}
      </ul>

      {/* TAB: PERIODS */}
      {tab === 'periods' && (
        <div className="row g-3">
          <div className="col-md-4">
            <div className="card">
              <div className="card-header fw-semibold">Tambah Periode</div>
              <form className="card-body d-flex flex-column gap-2" onSubmit={handleCreatePeriod}>
                <input className="form-control" placeholder="Nama (mis. 2025/2026)" value={periodForm.name} onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })} required />
                <label className="small text-muted">Tanggal Mulai</label>
                <input type="date" className="form-control" value={periodForm.startDate} onChange={(e) => setPeriodForm({ ...periodForm, startDate: e.target.value })} required />
                <label className="small text-muted">Tanggal Selesai</label>
                <input type="date" className="form-control" value={periodForm.endDate} onChange={(e) => setPeriodForm({ ...periodForm, endDate: e.target.value })} required />
                <div className="form-check">
                  <input id="pActive" type="checkbox" className="form-check-input" checked={periodForm.isActive} onChange={(e) => setPeriodForm({ ...periodForm, isActive: e.target.checked })} />
                  <label htmlFor="pActive" className="form-check-label">Jadikan periode aktif</label>
                </div>
                <button className="btn btn-primary btn-sm mt-1"><Plus size={15} className="me-1" />Simpan Periode</button>
              </form>
            </div>

            <div className="card mt-3">
              <div className="card-header fw-semibold">Opsi Serah Terima</div>
              <div className="card-body d-flex flex-column gap-2">
                <textarea className="form-control" rows={2} placeholder="Catatan serah terima (opsional)" value={handoverNotes} onChange={(e) => setHandoverNotes(e.target.value)} />
                <div className="form-check">
                  <input id="deactOld" type="checkbox" className="form-check-input" checked={deactivateOld} onChange={(e) => setDeactivateOld(e.target.checked)} />
                  <label htmlFor="deactOld" className="form-check-label small">Nonaktifkan akun Sekretaris & Bendahara lama</label>
                </div>
              </div>
            </div>
          </div>

          <div className="col-md-8">
            <div className="card">
              <div className="card-header fw-semibold">Daftar Periode</div>
              <div className="table-responsive">
                <table className="table table-hover mb-0 align-middle">
                  <thead>
                    <tr>
                      <th>Periode</th>
                      <th>Rentang</th>
                      <th>Status</th>
                      <th>Divisi / Pengurus</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {periods.map((p) => (
                      <tr key={p.id}>
                        <td className="fw-semibold">{p.name}</td>
                        <td className="small">{p.startDate?.slice(0, 10)} s/d {p.endDate?.slice(0, 10)}</td>
                        <td>{p.isActive ? <span className="badge bg-success">Aktif</span> : <span className="badge bg-secondary">Nonaktif</span>}</td>
                        <td className="small">{p._count?.divisions || 0} divisi · {p._count?.assignments || 0} pengurus</td>
                        <td>
                          {!p.isActive && (
                            <button className="btn btn-outline-primary btn-sm" onClick={() => handleHandover(p.id)}>
                              <RefreshCw size={14} className="me-1" /> Serah Terima & Aktifkan
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {periods.length === 0 && <tr><td colSpan={5} className="text-center text-muted py-3">Belum ada periode.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: DIVISIONS */}
      {tab === 'divisions' && (
        <div className="row g-3">
          <div className="col-md-4">
            <div className="card">
              <div className="card-header fw-semibold">Tambah Divisi</div>
              <form className="card-body d-flex flex-column gap-2" onSubmit={handleCreateDivision}>
                <select className="form-select" value={selectedPeriodId} onChange={(e) => setSelectedPeriodId(e.target.value)}>
                  {periods.map((p) => <option key={p.id} value={p.id}>{p.name} {p.isActive ? '(Aktif)' : ''}</option>)}
                </select>
                <input className="form-control" placeholder="Nama Divisi" value={divForm.name} onChange={(e) => setDivForm({ ...divForm, name: e.target.value })} required />
                <textarea className="form-control" rows={2} placeholder="Deskripsi (opsional)" value={divForm.description} onChange={(e) => setDivForm({ ...divForm, description: e.target.value })} />
                <button className="btn btn-primary btn-sm"><Plus size={15} className="me-1" />Tambah Divisi</button>
              </form>
            </div>
          </div>
          <div className="col-md-8">
            <div className="card">
              <div className="card-header fw-semibold">Daftar Divisi</div>
              <div className="table-responsive">
                <table className="table table-hover mb-0 align-middle">
                  <thead><tr><th>Nama Divisi</th><th>Deskripsi</th><th>Pengurus</th><th></th></tr></thead>
                  <tbody>
                    {divisions.map((d) => (
                      <tr key={d.id}>
                        <td className="fw-semibold">{d.name}</td>
                        <td className="small text-muted">{d.description || '-'}</td>
                        <td>{d._count?.assignments || 0}</td>
                        <td className="text-end">
                          <button className="btn btn-outline-danger btn-sm" onClick={() => handleDeleteDivision(d.id)}><Trash2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                    {divisions.length === 0 && <tr><td colSpan={4} className="text-center text-muted py-3">Belum ada divisi pada periode ini.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MEMBERS */}
      {tab === 'members' && (
        <div className="row g-3">
          <div className="col-md-4">
            <div className="card">
              <div className="card-header fw-semibold">Tambah Anggota</div>
              <form className="card-body d-flex flex-column gap-2" onSubmit={handleCreateMember}>
                <input className="form-control" placeholder="NIM" value={memberForm.nim} onChange={(e) => setMemberForm({ ...memberForm, nim: e.target.value })} required />
                <input className="form-control" placeholder="Nama Lengkap" value={memberForm.name} onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })} required />
                <input type="email" className="form-control" placeholder="Email (opsional)" value={memberForm.email} onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })} />
                <input className="form-control" placeholder="No. HP (opsional)" value={memberForm.phone} onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })} />
                <input className="form-control" placeholder="Angkatan (mis. 2024)" value={memberForm.angkatan} onChange={(e) => setMemberForm({ ...memberForm, angkatan: e.target.value })} />
                <button className="btn btn-primary btn-sm"><Plus size={15} className="me-1" />Simpan Anggota</button>
              </form>
            </div>
          </div>
          <div className="col-md-8">
            <div className="card">
              <div className="card-header fw-semibold">Daftar Anggota ({members.length})</div>
              <div className="table-responsive">
                <table className="table table-hover mb-0 align-middle">
                  <thead><tr><th>NIM</th><th>Nama</th><th>Angkatan</th><th>Kontak</th><th></th></tr></thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={m.id}>
                        <td>{m.nim}</td>
                        <td className="fw-semibold">{m.name}</td>
                        <td>{m.angkatan || '-'}</td>
                        <td className="small">{m.email || m.phone || '-'}</td>
                        <td className="text-end">
                          <button className="btn btn-outline-danger btn-sm" onClick={() => handleDeleteMember(m.id)}><Trash2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                    {members.length === 0 && <tr><td colSpan={5} className="text-center text-muted py-3">Belum ada anggota.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: ASSIGNMENTS */}
      {tab === 'assignments' && (
        <div className="row g-3">
          <div className="col-md-4">
            <div className="card">
              <div className="card-header fw-semibold">Tetapkan Pengurus</div>
              <form className="card-body d-flex flex-column gap-2" onSubmit={handleUpsertAssignment}>
                <select className="form-select" value={selectedPeriodId} onChange={(e) => setSelectedPeriodId(e.target.value)}>
                  {periods.map((p) => <option key={p.id} value={p.id}>{p.name} {p.isActive ? '(Aktif)' : ''}</option>)}
                </select>
                <select className="form-select" value={assignForm.memberId} onChange={(e) => setAssignForm({ ...assignForm, memberId: e.target.value })} required>
                  <option value="">-- Pilih Anggota --</option>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.nim} - {m.name}</option>)}
                </select>
                <select className="form-select" value={assignForm.divisionId} onChange={(e) => setAssignForm({ ...assignForm, divisionId: e.target.value })}>
                  <option value="">-- Tanpa Divisi (BPH Inti) --</option>
                  {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                <input className="form-control" placeholder="Jabatan (mis. Ketua, Sekretaris, Anggota)" value={assignForm.positionTitle} onChange={(e) => setAssignForm({ ...assignForm, positionTitle: e.target.value })} required />
                <div className="form-check">
                  <input id="isCore" type="checkbox" className="form-check-input" checked={assignForm.isCore} onChange={(e) => setAssignForm({ ...assignForm, isCore: e.target.checked })} />
                  <label htmlFor="isCore" className="form-check-label">Pengurus Inti (BPH)</label>
                </div>
                <button className="btn btn-primary btn-sm"><Plus size={15} className="me-1" />Simpan Pengurus</button>
              </form>
            </div>
          </div>
          <div className="col-md-8">
            <div className="card">
              <div className="card-header fw-semibold">Struktur Pengurus Periode</div>
              <div className="table-responsive">
                <table className="table table-hover mb-0 align-middle">
                  <thead><tr><th>Nama</th><th>NIM</th><th>Jabatan</th><th>Divisi</th><th></th></tr></thead>
                  <tbody>
                    {assignments.map((a) => (
                      <tr key={a.id}>
                        <td className="fw-semibold">{a.member?.name} {a.isCore && <span className="badge bg-info text-dark ms-1">BPH</span>}</td>
                        <td>{a.member?.nim}</td>
                        <td>{a.positionTitle}</td>
                        <td>{a.division?.name || '-'}</td>
                        <td className="text-end">
                          <button className="btn btn-outline-danger btn-sm" onClick={() => handleDeleteAssignment(a.id)}><Trash2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                    {assignments.length === 0 && <tr><td colSpan={5} className="text-center text-muted py-3">Belum ada pengurus pada periode ini.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: ACCOUNTS */}
      {tab === 'accounts' && canManageAccounts && (
        <div className="row g-3">
          <div className="col-md-4">
            <div className="card">
              <div className="card-header fw-semibold">Buat Akun Pengurus</div>
              <form className="card-body d-flex flex-column gap-2" onSubmit={handleCreateAccount}>
                <input className="form-control" placeholder="Nama" value={accForm.name} onChange={(e) => setAccForm({ ...accForm, name: e.target.value })} required />
                <input type="email" className="form-control" placeholder="Email Login" value={accForm.email} onChange={(e) => setAccForm({ ...accForm, email: e.target.value })} required />
                <input type="password" className="form-control" placeholder="Password (min 6 karakter)" value={accForm.password} onChange={(e) => setAccForm({ ...accForm, password: e.target.value })} required />
                <select className="form-select" value={accForm.role} onChange={(e) => setAccForm({ ...accForm, role: e.target.value })}>
                  <option value="SEKRETARIS">Sekretaris</option>
                  <option value="BENDAHARA">Bendahara</option>
                  <option value="KETUA_BPH">Ketua BPH</option>
                </select>
                <button className="btn btn-primary btn-sm"><Plus size={15} className="me-1" />Buat Akun</button>
              </form>
            </div>
          </div>
          <div className="col-md-8">
            <div className="card">
              <div className="card-header fw-semibold">Daftar Akun Organisasi</div>
              <div className="table-responsive">
                <table className="table table-hover mb-0 align-middle">
                  <thead><tr><th>Nama</th><th>Email</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead>
                  <tbody>
                    {accounts.map((acc) => (
                      <tr key={acc.id}>
                        <td className="fw-semibold">{acc.name}</td>
                        <td>{acc.email}</td>
                        <td><span className="badge bg-secondary">{acc.role}</span></td>
                        <td>{acc.isActive ? <span className="badge bg-success">Aktif</span> : <span className="badge bg-danger">Nonaktif</span>}</td>
                        <td>
                          <button className="btn btn-outline-secondary btn-sm" onClick={() => handleToggleAccount(acc.id)}>
                            {acc.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {accounts.length === 0 && <tr><td colSpan={5} className="text-center text-muted py-3">Belum ada akun.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
