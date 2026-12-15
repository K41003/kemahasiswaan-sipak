import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Copy, Pencil, Plus, Search, Trash2 } from "lucide-react";
import api, { errMsg } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Loading from "../components/Loading.jsx";
import Modal from "../components/Modal.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";
import Pagination from "../components/Pagination.jsx";
import {
  DIVISION_POSITIONS,
  MEMBER_STATUS,
  POSITION_LABEL,
  nextPeriode,
} from "../utils/format.js";

const TABS = [
  { key: "pengurus", label: "Pengurus" },
  { key: "anggota", label: "Anggota" },
  { key: "divisi", label: "Divisi" },
];

const Req = () => <span className="text-danger"> *</span>;

function ModalFooter({ busy, onCancel, form, text = "Simpan" }) {
  return (
    <>
      <button className="btn btn-light" onClick={onCancel} disabled={busy}>
        Batal
      </button>
      <button className="btn btn-primary" form={form} disabled={busy}>
        {busy && <span className="spinner-border spinner-border-sm me-2" />}
        {text}
      </button>
    </>
  );
}

/* ------------------------------ Pengurus ------------------------------ */

function BoardTab({ params, readOnly, goToTab }) {
  const toast = useToast();
  const [periods, setPeriods] = useState(null);
  const [periode, setPeriode] = useState("");
  const [rows, setRows] = useState(null);
  const [modal, setModal] = useState(null); // { id?, memberId, position, divisionId }
  const [copy, setCopy] = useState(null); // { toPeriode }
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [members, setMembers] = useState([]);
  const [divisions, setDivisions] = useState([]);

  const loadPeriods = async (select) => {
    const { data } = await api.get("/roster/board/periods", { params });
    setPeriods(data.items);
    setPeriode((cur) => select || cur || data.currentPeriode);
  };
  const loadRows = (p) =>
    api
      .get("/roster/board", { params: { ...params, periode: p } })
      .then((r) => setRows(r.data.items));

  useEffect(() => {
    setPeriode("");
    setRows(null);
    loadPeriods().catch((e) => toast.error(errMsg(e)));
  }, [params.organizationId]);

  useEffect(() => {
    if (!periode) return;
    setRows(null);
    loadRows(periode).catch((e) => toast.error(errMsg(e)));
  }, [periode, params.organizationId]);

  const openModal = async (row) => {
    try {
      const [m, d] = await Promise.all([
        api.get("/roster/members", {
          params: { ...params, status: "AKTIF", limit: 200 },
        }),
        api.get("/roster/divisions", { params }),
      ]);
      setMembers(m.data.items);
      setDivisions(d.data.items);
      setModal(
        row
          ? {
              id: row.id,
              memberName: row.member.name,
              position: row.position,
              divisionId: row.division?.id || "",
            }
          : { memberId: "", position: "STAF_DIVISI", divisionId: "" },
      );
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const refresh = async () => {
    await loadPeriods(periode);
    await loadRows(periode);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        position: modal.position,
        divisionId: DIVISION_POSITIONS.includes(modal.position)
          ? modal.divisionId || null
          : null,
      };
      const { data } = modal.id
        ? await api.put(`/roster/board/${modal.id}`, body)
        : await api.post("/roster/board", {
            ...body,
            memberId: Number(modal.memberId),
            periode,
          });
      toast.success(data.message);
      setModal(null);
      await refresh();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const { data } = await api.delete(`/roster/board/${del.id}`);
      toast.success(data.message);
      setDel(null);
      await refresh();
    } catch (err) {
      toast.error(errMsg(err));
      setDel(null);
    } finally {
      setBusy(false);
    }
  };

  const doCopy = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/roster/board/copy", {
        fromPeriode: periode,
        toPeriode: copy.toPeriode,
      });
      toast.success(data.message);
      const target = copy.toPeriode;
      setCopy(null);
      await loadPeriods(target);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (!periods || !periode) return <Loading />;
  const takenIds = new Set((rows || []).map((r) => r.member.id));
  const isDivPos = modal && DIVISION_POSITIONS.includes(modal.position);

  return (
    <>
      <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
        <div>
          <label className="form-label small fw-semibold mb-1">Periode</label>
          <select
            className="form-select"
            value={periode}
            onChange={(e) => setPeriode(e.target.value)}
          >
            {periods.map((p) => (
              <option key={p.periode} value={p.periode}>
                {p.periode}
                {p.isCurrent ? " (berjalan)" : ""} - {p.total} pengurus
              </option>
            ))}
          </select>
        </div>
        {!readOnly && (
          <div className="ms-auto d-flex gap-2">
            <button
              className="btn btn-outline-primary"
              disabled={!rows?.length}
              onClick={() => setCopy({ toPeriode: nextPeriode(periode) })}
            >
              <Copy size={16} className="me-1" />
              Salin ke periode baru
            </button>
            <button className="btn btn-primary" onClick={() => openModal(null)}>
              <Plus size={18} className="me-1" />
              Tambah Pengurus
            </button>
          </div>
        )}
      </div>

      {!rows ? (
        <Loading />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th>Jabatan</th>
                  <th>Nama</th>
                  <th>NIM</th>
                  <th>Divisi</th>
                  {!readOnly && <th />}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={readOnly ? 4 : 5}
                      className="text-center text-muted py-5"
                    >
                      Belum ada pengurus pada periode {periode}.
                      {!readOnly && (
                        <div className="mt-2">
                          Mulai dari{" "}
                          <button
                            className="btn btn-link p-0 align-baseline"
                            onClick={() => goToTab("anggota")}
                          >
                            daftar anggota
                          </button>
                          , lalu tambahkan jabatannya di sini.
                        </div>
                      )}
                    </td>
                  </tr>
                )}
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="fw-semibold">
                      {POSITION_LABEL[r.position]}
                    </td>
                    <td>{r.member.name}</td>
                    <td>{r.member.nim}</td>
                    <td>{r.division?.name || "-"}</td>
                    {!readOnly && (
                      <td className="text-end text-nowrap">
                        <button
                          className="btn btn-sm btn-outline-primary me-1"
                          onClick={() => openModal(r)}
                          aria-label="Ubah jabatan"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => setDel(r)}
                          aria-label="Hapus dari periode"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        show={!!modal}
        title={modal?.id ? "Ubah Jabatan" : `Tambah Pengurus - ${periode}`}
        onClose={() => !busy && setModal(null)}
        footer={
          <ModalFooter
            busy={busy}
            onCancel={() => setModal(null)}
            form="boardForm"
          />
        }
      >
        {modal && (
          <form id="boardForm" onSubmit={save}>
            <div className="mb-3">
              <label className="form-label fw-semibold">
                Anggota
                <Req />
              </label>
              {modal.id ? (
                <input
                  className="form-control"
                  value={modal.memberName}
                  disabled
                />
              ) : (
                <select
                  className="form-select"
                  required
                  value={modal.memberId}
                  onChange={(e) =>
                    setModal({ ...modal, memberId: e.target.value })
                  }
                >
                  <option value="">Pilih anggota aktif...</option>
                  {members
                    .filter((m) => !takenIds.has(m.id))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.nim})
                      </option>
                    ))}
                </select>
              )}
              {!modal.id && members.length === 0 && (
                <div className="form-text text-danger">
                  Belum ada anggota aktif. Tambahkan dulu di tab Anggota.
                </div>
              )}
            </div>
            <div className="mb-3">
              <label className="form-label fw-semibold">
                Jabatan
                <Req />
              </label>
              <select
                className="form-select"
                value={modal.position}
                onChange={(e) =>
                  setModal({ ...modal, position: e.target.value })
                }
              >
                {Object.entries(POSITION_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            {isDivPos && (
              <div className="mb-1">
                <label className="form-label fw-semibold">
                  Divisi
                  <Req />
                </label>
                <select
                  className="form-select"
                  required
                  value={modal.divisionId}
                  onChange={(e) =>
                    setModal({ ...modal, divisionId: e.target.value })
                  }
                >
                  <option value="">Pilih divisi...</option>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                {divisions.length === 0 && (
                  <div className="form-text text-danger">
                    Belum ada divisi. Buat dulu di tab Divisi.
                  </div>
                )}
              </div>
            )}
          </form>
        )}
      </Modal>

      <Modal
        show={!!copy}
        title="Salin pengurus ke periode baru"
        onClose={() => !busy && setCopy(null)}
        footer={
          <ModalFooter
            busy={busy}
            onCancel={() => setCopy(null)}
            form="copyForm"
            text="Salin"
          />
        }
      >
        {copy && (
          <form id="copyForm" onSubmit={doCopy}>
            <p>
              Susunan pengurus periode <strong>{periode}</strong> disalin
              sebagai titik awal serah terima. Hanya anggota berstatus Aktif
              yang ikut disalin. Setelah itu Anda bisa mengganti jabatan atau
              menghapus pengurus yang tidak lanjut.
            </p>
            <label className="form-label fw-semibold">
              Periode tujuan
              <Req />
            </label>
            <input
              className="form-control"
              required
              pattern="\d{4}/\d{4}"
              placeholder="2027/2028"
              value={copy.toPeriode}
              onChange={(e) => setCopy({ toPeriode: e.target.value })}
            />
            <div className="form-text">
              Periode tujuan harus belum memiliki data pengurus.
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        show={!!del}
        title="Hapus dari periode"
        message={`Hapus ${del?.member.name} (${del ? POSITION_LABEL[del.position] : ""}) dari kepengurusan ${periode}? Data anggotanya tidak ikut terhapus.`}
        confirmText="Ya, hapus"
        variant="danger"
        loading={busy}
        onConfirm={remove}
        onCancel={() => setDel(null)}
      />
    </>
  );
}

/* ------------------------------- Anggota ------------------------------- */

const EMPTY_MEMBER = {
  name: "",
  nim: "",
  email: "",
  phone: "",
  major: "",
  angkatan: "",
  status: "AKTIF",
  notes: "",
};

function MembersTab({ params, readOnly }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    api
      .get("/roster/members", {
        params: {
          ...params,
          q: q || undefined,
          status: status || undefined,
          page,
          limit: 10,
        },
      })
      .then((r) => setData(r.data))
      .catch((e) => toast.error(errMsg(e)));

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0); // jeda singkat saat mengetik pencarian
    return () => clearTimeout(t);
  }, [q, status, page, params.organizationId]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { id, _count, ...body } = edit;
      const res = id
        ? await api.put(`/roster/members/${id}`, body)
        : await api.post("/roster/members", body);
      toast.success(res.data.message);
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
      const { data: d } = await api.delete(`/roster/members/${del.id}`);
      toast.success(d.message);
      setDel(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
      setDel(null);
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });

  return (
    <>
      <div className="d-flex flex-wrap gap-2 mb-3">
        <div className="input-group" style={{ maxWidth: 320 }}>
          <span className="input-group-text">
            <Search size={16} />
          </span>
          <input
            className="form-control"
            placeholder="Cari nama, NIM, atau prodi"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          className="form-select"
          style={{ maxWidth: 180 }}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Filter status"
        >
          <option value="">Semua status</option>
          {Object.entries(MEMBER_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        {!readOnly && (
          <button
            className="btn btn-primary ms-auto"
            onClick={() => setEdit({ ...EMPTY_MEMBER })}
          >
            <Plus size={18} className="me-1" />
            Tambah Anggota
          </button>
        )}
      </div>

      {!data ? (
        <Loading />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>NIM</th>
                  <th>Prodi / Angkatan</th>
                  <th>Kontak</th>
                  <th>Status</th>
                  <th>Jabatan</th>
                  {!readOnly && <th />}
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 && (
                  <tr>
                    <td
                      colSpan={readOnly ? 6 : 7}
                      className="text-center text-muted py-5"
                    >
                      {q || status
                        ? "Tidak ada anggota yang cocok dengan pencarian."
                        : "Belum ada anggota. Tambahkan anggota pertama organisasi Anda."}
                    </td>
                  </tr>
                )}
                {data.items.map((m) => (
                  <tr key={m.id}>
                    <td className="fw-semibold">{m.name}</td>
                    <td>{m.nim}</td>
                    <td>
                      {m.major || "-"}
                      {m.angkatan ? ` / ${m.angkatan}` : ""}
                    </td>
                    <td className="small">
                      {m.email || "-"}
                      <div className="text-muted">{m.phone || ""}</div>
                    </td>
                    <td>
                      <span className={`badge ${MEMBER_STATUS[m.status].cls}`}>
                        {MEMBER_STATUS[m.status].label}
                      </span>
                    </td>
                    <td>{m._count.assignments}x</td>
                    {!readOnly && (
                      <td className="text-end text-nowrap">
                        <button
                          className="btn btn-sm btn-outline-primary me-1"
                          onClick={() =>
                            setEdit({
                              ...EMPTY_MEMBER,
                              ...m,
                              email: m.email || "",
                              phone: m.phone || "",
                              major: m.major || "",
                              angkatan: m.angkatan || "",
                              notes: m.notes || "",
                            })
                          }
                          aria-label="Ubah anggota"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => setDel(m)}
                          aria-label="Hapus anggota"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {data && (
        <Pagination
          page={data.page}
          totalPages={data.totalPages}
          onChange={setPage}
        />
      )}

      <Modal
        show={!!edit}
        size="lg"
        title={edit?.id ? "Ubah Anggota" : "Tambah Anggota"}
        onClose={() => !busy && setEdit(null)}
        footer={
          <ModalFooter
            busy={busy}
            onCancel={() => setEdit(null)}
            form="memberForm"
          />
        }
      >
        {edit && (
          <form id="memberForm" onSubmit={save} className="row g-3">
            <div className="col-md-8">
              <label className="form-label fw-semibold">
                Nama lengkap
                <Req />
              </label>
              <input
                className="form-control"
                required
                maxLength={150}
                value={edit.name}
                onChange={set("name")}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">
                NIM
                <Req />
              </label>
              <input
                className="form-control"
                required
                minLength={5}
                maxLength={30}
                value={edit.nim}
                onChange={set("nim")}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">Program studi</label>
              <input
                className="form-control"
                maxLength={100}
                value={edit.major}
                onChange={set("major")}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold">Angkatan</label>
              <input
                type="number"
                className="form-control"
                min={2000}
                max={new Date().getFullYear() + 1}
                value={edit.angkatan}
                onChange={set("angkatan")}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold">Status</label>
              <select
                className="form-select"
                value={edit.status}
                onChange={set("status")}
              >
                {Object.entries(MEMBER_STATUS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">Email</label>
              <input
                type="email"
                className="form-control"
                maxLength={150}
                value={edit.email}
                onChange={set("email")}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">
                Telepon / WhatsApp
              </label>
              <input
                className="form-control"
                maxLength={20}
                value={edit.phone}
                onChange={set("phone")}
              />
            </div>
            <div className="col-12">
              <label className="form-label fw-semibold">Catatan</label>
              <input
                className="form-control"
                maxLength={255}
                value={edit.notes}
                onChange={set("notes")}
              />
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        show={!!del}
        title="Hapus Anggota"
        message={`Hapus ${del?.name} (${del?.nim}) dari daftar anggota?`}
        confirmText="Ya, hapus"
        variant="danger"
        loading={busy}
        onConfirm={remove}
        onCancel={() => setDel(null)}
      />
    </>
  );
}

/* -------------------------------- Divisi -------------------------------- */

function DivisionsTab({ params, readOnly }) {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    api
      .get("/roster/divisions", { params })
      .then((r) => setItems(r.data.items))
      .catch((e) => toast.error(errMsg(e)));
  useEffect(() => {
    load();
  }, [params.organizationId]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { name: edit.name, description: edit.description };
      const { data } = edit.id
        ? await api.put(`/roster/divisions/${edit.id}`, body)
        : await api.post("/roster/divisions", body);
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
      const { data } = await api.delete(`/roster/divisions/${del.id}`);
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
      {!readOnly && (
        <div className="d-flex justify-content-end mb-3">
          <button
            className="btn btn-primary"
            onClick={() => setEdit({ name: "", description: "" })}
          >
            <Plus size={18} className="me-1" />
            Tambah Divisi
          </button>
        </div>
      )}
      <div className="card">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th>Divisi</th>
                <th>Deskripsi</th>
                <th>Dipakai</th>
                {!readOnly && <th />}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td
                    colSpan={readOnly ? 3 : 4}
                    className="text-center text-muted py-5"
                  >
                    Belum ada divisi. Contoh: Humas, Acara, Dokumentasi.
                  </td>
                </tr>
              )}
              {items.map((d) => (
                <tr key={d.id}>
                  <td className="fw-semibold">{d.name}</td>
                  <td>{d.description || "-"}</td>
                  <td>{d._count.assignments}</td>
                  {!readOnly && (
                    <td className="text-end text-nowrap">
                      <button
                        className="btn btn-sm btn-outline-primary me-1"
                        onClick={() =>
                          setEdit({ ...d, description: d.description || "" })
                        }
                        aria-label="Ubah divisi"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => setDel(d)}
                        aria-label="Hapus divisi"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        show={!!edit}
        title={edit?.id ? "Ubah Divisi" : "Tambah Divisi"}
        onClose={() => !busy && setEdit(null)}
        footer={
          <ModalFooter
            busy={busy}
            onCancel={() => setEdit(null)}
            form="divForm"
          />
        }
      >
        {edit && (
          <form id="divForm" onSubmit={save}>
            <div className="mb-3">
              <label className="form-label fw-semibold">
                Nama divisi
                <Req />
              </label>
              <input
                className="form-control"
                required
                maxLength={100}
                value={edit.name}
                onChange={(e) => setEdit({ ...edit, name: e.target.value })}
              />
            </div>
            <div>
              <label className="form-label fw-semibold">Deskripsi</label>
              <input
                className="form-control"
                maxLength={255}
                value={edit.description}
                onChange={(e) =>
                  setEdit({ ...edit, description: e.target.value })
                }
              />
            </div>
          </form>
        )}
      </Modal>
      <ConfirmModal
        show={!!del}
        title="Hapus Divisi"
        message={`Hapus divisi "${del?.name}"?`}
        confirmText="Ya, hapus"
        variant="danger"
        loading={busy}
        onConfirm={remove}
        onCancel={() => setDel(null)}
      />
    </>
  );
}

/* --------------------------------- Halaman --------------------------------- */

export default function Roster() {
  const { isWaka } = useAuth();
  const { orgId } = useParams();
  const toast = useToast();
  const [tab, setTab] = useState("pengurus");
  const [orgs, setOrgs] = useState([]);
  const [selectedOrgId, setSelectedOrgId] = useState(orgId || "");

  useEffect(() => {
    if (!isWaka) return;
    api
      .get("/organizations")
      .then((r) => {
        setOrgs(r.data.items);
        if (!orgId && r.data.items.length > 0) {
          setSelectedOrgId(String(r.data.items[0].id));
        }
      })
      .catch((e) => toast.error(errMsg(e)));
  }, [isWaka, orgId]);

  useEffect(() => {
    if (orgId) setSelectedOrgId(orgId);
  }, [orgId]);

  const activeOrgId = orgId || selectedOrgId;
  const params = isWaka ? { organizationId: activeOrgId } : {};
  const org = isWaka
    ? orgs.find((o) => String(o.id) === String(activeOrgId))
    : null;

  if (isWaka && orgs.length === 0) return <Loading />;
  if (isWaka && orgs.length > 0 && activeOrgId && !org) {
    return (
      <div className="alert alert-warning">
        Organisasi tidak ditemukan. <Link to="/organisasi">Kembali</Link>
      </div>
    );
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-end mb-3 flex-wrap gap-2">
        <div>
          {orgId && (
            <Link
              to="/organisasi"
              className="small text-decoration-none d-inline-flex align-items-center mb-1"
            >
              <ArrowLeft size={14} className="me-1" />
              Daftar organisasi
            </Link>
          )}
          <h1 className="page-title mb-0">
            {isWaka && org
              ? `Anggota & Pengurus - ${org.shortName || org.name}`
              : "Anggota & Pengurus"}
          </h1>
          <small className="text-muted">
            {isWaka
              ? "Pemantauan struktur pengurus per periode & daftar anggota organisasi."
              : "Kelola daftar anggota, divisi, dan susunan pengurus tiap periode."}
          </small>
        </div>
        {isWaka && (
          <select
            className="form-select"
            style={{ maxWidth: 220 }}
            value={activeOrgId}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            aria-label="Organisasi"
          >
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.shortName || o.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <ul className="nav nav-tabs mb-3">
        {TABS.map((t) => (
          <li className="nav-item" key={t.key}>
            <button
              className={`nav-link ${tab === t.key ? "active" : ""}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          </li>
        ))}
      </ul>
      {tab === "pengurus" && (
        <BoardTab params={params} readOnly={isWaka} goToTab={setTab} />
      )}
      {tab === "anggota" && <MembersTab params={params} readOnly={isWaka} />}
      {tab === "divisi" && <DivisionsTab params={params} readOnly={isWaka} />}
    </>
  );
}
