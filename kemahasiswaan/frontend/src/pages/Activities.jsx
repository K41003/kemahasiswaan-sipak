import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileText,
  MapPin,
  Plus,
  Search,
  Users,
} from "lucide-react";
import api, { errMsg } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Loading from "../components/Loading.jsx";
import ActivityFormModal from "../components/ActivityFormModal.jsx";
import { ACTIVITY_STATUS, fmtRange } from "../utils/format.js";

export default function Activities() {
  const { isWaka } = useAuth();
  const { orgId } = useParams();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [selectedOrgId, setSelectedOrgId] = useState(orgId || "");
  const [periode, setPeriode] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState(null);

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
  const base = isWaka ? { organizationId: activeOrgId } : {};

  const load = () => {
    if (isWaka && !activeOrgId) return;
    api
      .get("/activities", {
        params: {
          ...base,
          periode: periode || undefined,
          status: status || undefined,
          q: q || undefined,
        },
      })
      .then((r) => setData(r.data))
      .catch((e) => toast.error(errMsg(e)));
  };

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    const exportCsv = () => {
    const headers = ['Nama Proker', 'Periode', 'Tanggal', 'Divisi', 'Status', 'LPJ', 'Dokumentasi', 'Keterangan Batal'];
    const rows = data.items.map((a) => [
      `"${(a.title || '').replace(/"/g, '""')}"`,
      `"${a.periode || ''}"`,
      `"${fmtRange(a.startDate, a.endDate)}"`,
      `"${a.division?.name || '-'}"`,
      `"${ACTIVITY_STATUS[a.status]?.label || a.status}"`,
      `"${a.lpjName || '-'}"`,
      `"${a.documentationName || '-'}"`,
      `"${(a.cancelReason || '-').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap-Proker-${shownPeriode || 'Semua'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return () => clearTimeout(t);
  }, [periode, status, q, activeOrgId]);

  const org = isWaka
    ? orgs.find((o) => String(o.id) === String(activeOrgId))
    : null;

  if (isWaka && orgs.length > 0 && activeOrgId && !org) {
    const exportCsv = () => {
    const headers = ['Nama Proker', 'Periode', 'Tanggal', 'Divisi', 'Status', 'LPJ', 'Dokumentasi', 'Keterangan Batal'];
    const rows = data.items.map((a) => [
      `"${(a.title || '').replace(/"/g, '""')}"`,
      `"${a.periode || ''}"`,
      `"${fmtRange(a.startDate, a.endDate)}"`,
      `"${a.division?.name || '-'}"`,
      `"${ACTIVITY_STATUS[a.status]?.label || a.status}"`,
      `"${a.lpjName || '-'}"`,
      `"${a.documentationName || '-'}"`,
      `"${(a.cancelReason || '-').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap-Proker-${shownPeriode || 'Semua'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
      <div className="alert alert-warning">
        Organisasi tidak ditemukan. <Link to="/organisasi">Kembali</Link>
      </div>
    );
  }
  if (!data) return <Loading />;

  const shownPeriode = periode || data.periode;

  const exportCsv = () => {
    const headers = ['Nama Proker', 'Periode', 'Tanggal', 'Divisi', 'Status', 'LPJ', 'Dokumentasi', 'Keterangan Batal'];
    const rows = data.items.map((a) => [
      `"${(a.title || '').replace(/"/g, '""')}"`,
      `"${a.periode || ''}"`,
      `"${fmtRange(a.startDate, a.endDate)}"`,
      `"${a.division?.name || '-'}"`,
      `"${ACTIVITY_STATUS[a.status]?.label || a.status}"`,
      `"${a.lpjName || '-'}"`,
      `"${a.documentationName || '-'}"`,
      `"${(a.cancelReason || '-').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap-Proker-${shownPeriode || 'Semua'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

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
              ? `Program Kerja - ${org.shortName || org.name}`
              : "Program Kerja & Kegiatan"}
          </h1>
          <small className="text-muted">
            {isWaka
              ? "Pemantauan program kerja & realisasi kegiatan organisasi."
              : "Rencanakan kegiatan, bentuk panitia, dan pantau progres tugas."}
          </small>
        </div>
        <div className="d-flex gap-2">
          {data.items.length > 0 && (
            <button type="button" className="btn btn-outline-secondary" onClick={exportCsv}>
              <FileText size={16} className="me-1" /> Ekspor Rekap
            </button>
          )}
          {!isWaka && (
            <button className="btn btn-primary" onClick={() => setEdit({})}>
              <Plus size={18} className="me-1" />
              Tambah Kegiatan
            </button>
          )}
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 mb-3">
        {isWaka && (
          <select
            className="form-select"
            style={{ maxWidth: 220 }}
            value={activeOrgId}
            onChange={(e) => {
              setSelectedOrgId(e.target.value);
              setPeriode("");
            }}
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

      {data.items.length === 0 ? (
        <div className="card">
          <div className="card-body text-center text-muted py-5">
            {q || status
              ? "Tidak ada kegiatan yang cocok."
              : `Belum ada kegiatan pada periode ${shownPeriode}.`}
            {!isWaka && !q && !status && (
              <div className="mt-2">
                Klik <strong>Tambah Kegiatan</strong> untuk menyusun program
                kerja pertama.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="row g-3">
          {Object.entries(
            [...data.items]
              .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
              .reduce((acc, a) => {
                const key = a.startDate
                  ? new Date(a.startDate).toLocaleDateString("id-ID", {
                      month: "long",
                      year: "numeric",
                    })
                  : "Jadwal Belum Ditentukan";
                if (!acc[key]) acc[key] = [];
                acc[key].push(a);
                return acc;
              }, {})
          ).map(([monthLabel, list]) => (
            <div className="col-md-6 col-xl-4" key={monthLabel}>
              <div className="card h-100">
                <div className="card-header bg-white fw-semibold d-flex align-items-center gap-2">
                  <CalendarDays size={16} className="text-primary" />
                  <span>{monthLabel}</span>
                  <span className="badge bg-light text-dark ms-auto">
                    {list.length} proker
                  </span>
                </div>
                <div className="card-body d-flex flex-column gap-2">
                  {list.map((a) => (
                    <Link
                      key={a.id}
                      to={`/kegiatan/${a.id}`}
                      className="text-decoration-none border rounded p-2 d-flex justify-content-between align-items-start gap-2 bg-light-subtle"
                    >
                      <div>
                        <div className="fw-semibold text-body">{a.title}</div>
                        <div className="small text-muted">
                          {fmtRange(a.startDate, a.endDate)}
                        </div>
                      </div>
                      <span className={`badge ${ACTIVITY_STATUS[a.status].cls}`}>
                        {ACTIVITY_STATUS[a.status].label}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ActivityFormModal
        activity={edit}
        periode={shownPeriode}
        onClose={() => setEdit(null)}
        onSaved={() => {
          setEdit(null);
          load();
        }}
      />
    </>
  );
}
