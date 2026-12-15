import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Download, FileText, RotateCcw, Upload, XCircle } from 'lucide-react';
import api, { errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Loading from '../components/Loading.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import { ACTION_LABEL, fmtDate, fmtDateTime, fmtSize, MAX_FILE_MB, validateFile } from '../utils/format.js';
import { downloadDocument } from '../utils/download.js';

const ACTIONS = {
  SETUJU: { title: 'Setujui Surat', message: 'Surat akan ditandai sebagai disetujui dan organisasi akan menerima notifikasi. Lanjutkan?', confirmText: 'Ya, setujui', variant: 'success', noteLabel: 'Catatan (opsional)', noteRequired: false },
  REVISI: { title: 'Minta Revisi', message: 'Organisasi akan diminta memperbaiki dan mengunggah ulang dokumen.', confirmText: 'Kirim permintaan revisi', variant: 'warning', noteLabel: 'Catatan revisi', noteRequired: true },
  TOLAK: { title: 'Tolak Surat', message: 'Penolakan bersifat final. Sertakan alasan penolakan.', confirmText: 'Ya, tolak', variant: 'danger', noteLabel: 'Alasan penolakan', noteRequired: true },
};

function Info({ label, children }) {
  return (
    <div className="col-sm-6">
      <div className="text-muted small">{label}</div>
      <div className="fw-semibold">{children || '-'}</div>
    </div>
  );
}

export default function SubmissionDetail() {
  const { id } = useParams();
  const { isWaka } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [s, setS] = useState(null);
  const [action, setAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const startedRef = useRef(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/submissions/${id}`);
      setS(data.submission);
      return data.submission;
    } catch (e) {
      toast.error(errMsg(e));
      navigate('/pengajuan', { replace: true });
      return null;
    }
  }, [id]);

  useEffect(() => {
    startedRef.current = false;
    load().then((sub) => {
      // Saat Waka III membuka pengajuan baru, status otomatis menjadi "Sedang diperiksa"
      if (sub && isWaka && sub.status === 'MENUNGGU_PEMERIKSAAN' && !startedRef.current) {
        startedRef.current = true;
        api.post(`/submissions/${id}/review`, { action: 'MULAI_PERIKSA' }).then(load).catch(() => {});
      }
    });
  }, [id]);

  const doDownload = async (doc) => {
    try {
      await downloadDocument(s.id, doc);
    } catch (e) {
      toast.error(e.message);
    }
  };

  const confirmAction = async (note) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/submissions/${id}/review`, { action, note });
      toast.success(data.message);
      setAction(null);
      await load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const uploadRevision = async (e) => {
    e.preventDefault();
    const fe = validateFile(file);
    setFileError(fe || '');
    if (fe) return;
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    try {
      const { data } = await api.post(`/submissions/${id}/revision`, fd);
      toast.success(data.message);
      setFile(null);
      e.target.reset();
      await load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (!s) return <Loading />;

  const decidable = isWaka && ['MENUNGGU_PEMERIKSAAN', 'SEDANG_DIPERIKSA'].includes(s.status);
  const lastRevisionNote = s.reviews.find((r) => r.action === 'REVISI')?.note;

  const events = [
    ...s.reviews.map((r) => ({ key: `r${r.id}`, label: ACTION_LABEL[r.action], by: r.reviewer.name, at: r.createdAt, note: r.note })),
    { key: 'sub', label: 'Surat diajukan', by: s.submittedBy.name, at: s.submittedAt, note: null },
  ].sort((a, b) => new Date(b.at) - new Date(a.at));

  return (
    <>
      <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
        <div>
          <h1 className="page-title mb-1">{s.subject}</h1>
          <div className="text-muted">{s.letterNumber}</div>
        </div>
        <StatusBadge status={s.status} />
      </div>

      {!isWaka && s.status === 'MEMERLUKAN_REVISI' && (
        <div className="alert alert-warning">
          <div className="fw-semibold mb-1">Surat memerlukan revisi</div>
          <div style={{ whiteSpace: 'pre-wrap' }}>{lastRevisionNote}</div>
        </div>
      )}
      {!isWaka && s.status === 'DISETUJUI' && (
        <div className="alert alert-success">Surat telah disetujui. Dokumen dapat diunduh pada bagian "Dokumen".</div>
      )}
      {s.status === 'DITOLAK' && (
        <div className="alert alert-danger">
          <div className="fw-semibold mb-1">Surat ditolak</div>
          <div style={{ whiteSpace: 'pre-wrap' }}>{s.reviews.find((r) => r.action === 'TOLAK')?.note}</div>
        </div>
      )}

      <div className="row g-3">
        <div className="col-lg-7">
          <div className="card mb-3">
            <div className="card-header">Informasi Surat</div>
            <div className="card-body row g-3">
              <Info label="Organisasi">{s.organization.name}</Info>
              <Info label="Jenis Surat">{s.category.name}</Info>
              <Info label="Kegiatan Terkait">{s.activity ? <Link to={`/kegiatan/${s.activity.id}`}>{s.activity.title}</Link> : null}</Info>
              <Info label="Nomor Surat">{s.letterNumber}</Info>
              <Info label="Tanggal Surat">{fmtDate(s.letterDate)}</Info>
              <Info label="Tujuan">{s.destination}</Info>
              <Info label="Diajukan Oleh">{s.submittedBy.name}</Info>
              <Info label="Tanggal Pengajuan">{fmtDateTime(s.submittedAt)}</Info>
              <Info label={s.status === 'DITOLAK' ? 'Tanggal Penolakan' : 'Tanggal Persetujuan'}>
                {s.decidedAt ? fmtDateTime(s.decidedAt) : null}
              </Info>
              {s.decidedBy && <Info label="Diproses Oleh">{s.decidedBy.name}</Info>}
              <div className="col-12">
                <div className="text-muted small">Keterangan Tambahan</div>
                <div style={{ whiteSpace: 'pre-wrap' }}>{s.notes || '-'}</div>
              </div>
            </div>
          </div>

          {decidable && (
            <div className="card mb-3">
              <div className="card-header">Tindakan Pemeriksaan</div>
              <div className="card-body d-flex flex-wrap gap-2">
                <button className="btn btn-success" onClick={() => setAction('SETUJU')}><CheckCircle2 size={17} className="me-2" />Setujui</button>
                <button className="btn btn-warning" onClick={() => setAction('REVISI')}><RotateCcw size={17} className="me-2" />Minta Revisi</button>
                <button className="btn btn-danger" onClick={() => setAction('TOLAK')}><XCircle size={17} className="me-2" />Tolak</button>
              </div>
            </div>
          )}

          {!isWaka && s.status === 'MEMERLUKAN_REVISI' && (
            <div className="card mb-3">
              <div className="card-header">Unggah Dokumen Revisi</div>
              <form className="card-body" onSubmit={uploadRevision} noValidate>
                <input type="file" className={`form-control ${fileError ? 'is-invalid' : ''}`} accept=".pdf,.docx" onChange={(e) => setFile(e.target.files[0] || null)} />
                {fileError && <div className="invalid-feedback">{fileError}</div>}
                <div className="file-hint mt-1 mb-3">PDF atau DOCX, maksimal {MAX_FILE_MB} MB.</div>
                <button className="btn btn-primary" disabled={busy}>
                  {busy ? <span className="spinner-border spinner-border-sm me-2" /> : <Upload size={16} className="me-2" />}
                  Kirim Revisi
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="col-lg-5">
          <div className="card mb-3">
            <div className="card-header">Dokumen</div>
            <ul className="list-group list-group-flush">
              {s.documents.map((d) => (
                <li key={d.id} className="list-group-item d-flex justify-content-between align-items-center gap-2">
                  <div className="d-flex gap-2 align-items-start" style={{ minWidth: 0 }}>
                    <FileText size={20} className="text-primary mt-1 flex-shrink-0" />
                    <div style={{ minWidth: 0 }}>
                      <div className="fw-semibold text-truncate">{d.originalName}</div>
                      <div className="small text-muted">
                        Versi {d.version}{d.version === s.documents[0].version ? ' (terbaru)' : ''} · {fmtSize(d.size)} · {fmtDateTime(d.createdAt)}
                      </div>
                    </div>
                  </div>
                  <button className="btn btn-sm btn-outline-primary flex-shrink-0" onClick={() => doDownload(d)} aria-label="Unduh">
                    <Download size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <div className="card-header">Riwayat Proses</div>
            <div className="card-body">
              <ul className="timeline">
                {events.map((ev) => (
                  <li key={ev.key}>
                    <div className="fw-semibold">{ev.label}</div>
                    <div className="small text-muted">{ev.by} · {fmtDateTime(ev.at)}</div>
                    {ev.note && <div className="small mt-1 p-2 bg-light rounded" style={{ whiteSpace: 'pre-wrap' }}>{ev.note}</div>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        show={!!action}
        {...(action ? ACTIONS[action] : {})}
        loading={busy}
        onConfirm={confirmAction}
        onCancel={() => setAction(null)}
      />
    </>
  );
}
