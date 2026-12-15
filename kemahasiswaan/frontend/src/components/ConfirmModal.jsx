import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';

// Modal konfirmasi; opsional meminta catatan (wajib untuk revisi/penolakan)
export default function ConfirmModal({
  show,
  title,
  message,
  confirmText = 'Ya, lanjutkan',
  variant = 'primary',
  noteLabel,
  noteRequired = false,
  loading = false,
  onConfirm,
  onCancel,
}) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (show) {
      setNote('');
      setError('');
    }
  }, [show]);

  const submit = () => {
    if (noteLabel && noteRequired && !note.trim()) {
      setError(`${noteLabel} wajib diisi.`);
      return;
    }
    onConfirm(note.trim());
  };

  return (
    <Modal
      show={show}
      title={title}
      onClose={loading ? () => {} : onCancel}
      footer={
        <>
          <button className="btn btn-light" onClick={onCancel} disabled={loading}>
            Batal
          </button>
          <button className={`btn btn-${variant}`} onClick={submit} disabled={loading}>
            {loading && <span className="spinner-border spinner-border-sm me-2" />}
            {confirmText}
          </button>
        </>
      }
    >
      <p className="mb-3">{message}</p>
      {noteLabel && (
        <div>
          <label className="form-label fw-semibold">
            {noteLabel} {noteRequired && <span className="text-danger">*</span>}
          </label>
          <textarea
            className={`form-control ${error ? 'is-invalid' : ''}`}
            rows="4"
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {error && <div className="invalid-feedback">{error}</div>}
        </div>
      )}
    </Modal>
  );
}
