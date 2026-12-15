import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Download, Send } from "lucide-react";
import api, { errMsg } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { fmtSize, MAX_FILE_MB, validateFile } from "../utils/format.js";

const today = () => new Date().toISOString().slice(0, 10);

export default function SubmissionForm() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [cats, setCats] = useState([]);
  const [acts, setActs] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [f, setF] = useState({
    categoryId: "",
    activityId: search.get("kegiatan") || "",
    letterNumber: "",
    letterDate: today(),
    subject: "",
    destination: "",
    notes: "",
  });
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get("/categories")
      .then((r) => setCats(r.data.items))
      .catch((e) => toast.error(errMsg(e)));
    api
      .get("/activities", { params: { periode: "SEMUA" } })
      .then((r) => setActs(r.data.items.filter((a) => a.status !== "BATAL")))
      .catch(() => {});
    api
      .get("/templates")
      .then((r) => setTemplates(r.data.items || []))
      .catch(() => {});
  }, []);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const matchedTemplates = templates.filter(
    (t) => String(t.categoryId) === String(f.categoryId),
  );

  const downloadTemplate = async (tpl) => {
    try {
      const res = await api.get(`/templates/${tpl.id}/download`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = tpl.fileName || `${tpl.name}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const validate = () => {
    const er = {};
    if (!f.categoryId) er.categoryId = "Jenis surat wajib dipilih.";
    if (!f.letterDate) er.letterDate = "Tanggal surat wajib diisi.";
    if (!f.subject.trim()) er.subject = "Perihal wajib diisi.";
    if (!f.destination.trim()) er.destination = "Tujuan surat wajib diisi.";
    const fe = validateFile(file);
    if (fe) er.file = fe;
    return er;
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = validate();
    setErrors(er);
    if (Object.keys(er).length) return;

    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    fd.append("file", file);
    setBusy(true);
    try {
      const { data } = await api.post("/submissions", fd);
      toast.success(data.message);
      navigate(`/pengajuan/${data.submission.id}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const field = (k) => `form-control ${errors[k] ? "is-invalid" : ""}`;
  const fb = (k) =>
    errors[k] && <div className="invalid-feedback">{errors[k]}</div>;

  return (
    <>
      <h1 className="page-title mb-1">Ajukan Surat</h1>
      <p className="text-muted mb-4">
        Unduh template surat jika tersedia, sesuaikan di Microsoft Word, lalu
        unggah sebagai PDF atau DOCX.
      </p>
      <div className="card">
        <form className="card-body row g-3" onSubmit={submit} noValidate>
          <div className="col-md-6">
            <label className="form-label fw-semibold">Nama Organisasi</label>
            <input
              className="form-control"
              value={user.organization?.name || ""}
              disabled
            />
          </div>
          <div className="col-md-6">
            <label className="form-label fw-semibold">
              Jenis Surat <span className="text-danger">*</span>
            </label>
            <select
              className={`form-select ${errors.categoryId ? "is-invalid" : ""}`}
              value={f.categoryId}
              onChange={set("categoryId")}
            >
              <option value="">Pilih jenis surat</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {fb("categoryId")}
            {matchedTemplates.length > 0 && (
              <div className="mt-2 d-flex flex-wrap gap-2">
                {matchedTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => downloadTemplate(tpl)}
                  >
                    <Download size={14} className="me-1" />
                    Unduh Template: {tpl.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="col-12">
            <label className="form-label fw-semibold">Kegiatan Terkait</label>
            <select
              className="form-select"
              value={f.activityId}
              onChange={set("activityId")}
            >
              <option value="">Tidak terkait kegiatan tertentu</option>
              {acts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} ({a.periode})
                </option>
              ))}
            </select>
            <div className="form-text">
              Opsional. Menautkan surat ke program kerja agar proposal, izin,
              dan LPJ satu kegiatan terkumpul di satu tempat.
            </div>
          </div>
          <div className="col-md-6">
            <label className="form-label fw-semibold">Nomor Surat</label>
            <input
              className={field("letterNumber")}
              value={f.letterNumber}
              onChange={set("letterNumber")}
              maxLength={100}
              placeholder="Kosongkan untuk penomoran otomatis"
            />
            {fb("letterNumber")}
            <div className="form-text">
              Opsional. Jika dikosongkan, sistem akan membuat nomor surat
              otomatis sesuai urutan kategori dan tahun.
            </div>
          </div>
          <div className="col-md-6">
            <label className="form-label fw-semibold">
              Tanggal Surat <span className="text-danger">*</span>
            </label>
            <input
              type="date"
              className={field("letterDate")}
              value={f.letterDate}
              onChange={set("letterDate")}
            />
            {fb("letterDate")}
          </div>
          <div className="col-12">
            <label className="form-label fw-semibold">
              Perihal <span className="text-danger">*</span>
            </label>
            <input
              className={field("subject")}
              value={f.subject}
              onChange={set("subject")}
              maxLength={255}
            />
            {fb("subject")}
          </div>
          <div className="col-12">
            <label className="form-label fw-semibold">
              Tujuan Surat <span className="text-danger">*</span>
            </label>
            <input
              className={field("destination")}
              value={f.destination}
              onChange={set("destination")}
              maxLength={255}
              placeholder="Contoh: Wakil Ketua III Bidang Kemahasiswaan"
            />
            {fb("destination")}
          </div>
          <div className="col-12">
            <label className="form-label fw-semibold">
              Keterangan Tambahan
            </label>
            <textarea
              className={field("notes")}
              rows="3"
              value={f.notes}
              onChange={set("notes")}
              maxLength={2000}
            />
          </div>
          <div className="col-12">
            <label className="form-label fw-semibold">
              File Dokumen Surat <span className="text-danger">*</span>
            </label>
            <input
              type="file"
              className={field("file")}
              accept=".pdf,.docx"
              onChange={(e) => setFile(e.target.files[0] || null)}
            />
            {fb("file")}
            <div className="file-hint mt-1">
              Format PDF atau DOCX, maksimal {MAX_FILE_MB} MB.
              {file && ` Dipilih: ${file.name} (${fmtSize(file.size)})`}
            </div>
          </div>
          <div className="col-12 d-flex gap-2 justify-content-end">
            <button
              type="button"
              className="btn btn-light"
              onClick={() => navigate("/pengajuan")}
              disabled={busy}
            >
              Batal
            </button>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? (
                <span className="spinner-border spinner-border-sm me-2" />
              ) : (
                <Send size={16} className="me-2" />
              )}
              Kirim Pengajuan
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
