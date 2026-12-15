export const STATUS = {
  MENUNGGU_PEMERIKSAAN: 'Menunggu pemeriksaan',
  SEDANG_DIPERIKSA: 'Sedang diperiksa',
  MEMERLUKAN_REVISI: 'Memerlukan revisi',
  DISETUJUI: 'Disetujui',
  DITOLAK: 'Ditolak',
};

export const ACTION_LABEL = {
  MULAI_PERIKSA: 'Mulai diperiksa',
  SETUJU: 'Disetujui',
  REVISI: 'Diminta revisi',
  TOLAK: 'Ditolak',
};

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

export const fmtDateTime = (d) =>
  d
    ? new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '-';

export const monthLabel = (key) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
};

export const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export const MAX_FILE_MB = 10;

// Validasi file di sisi klien (validasi sebenarnya tetap dilakukan di server)
export function validateFile(file) {
  if (!file) return 'File dokumen wajib dipilih.';
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['pdf', 'docx'].includes(ext)) return 'Format file harus PDF atau DOCX.';
  if (file.size > MAX_FILE_MB * 1024 * 1024) return `Ukuran file maksimal ${MAX_FILE_MB} MB.`;
  return null;
}

export const POSITION_LABEL = {
  KETUA: 'Ketua',
  WAKIL_KETUA: 'Wakil Ketua',
  SEKRETARIS: 'Sekretaris',
  BENDAHARA: 'Bendahara',
  KEPALA_DIVISI: 'Kepala Divisi',
  STAF_DIVISI: 'Staf Divisi',
};

export const DIVISION_POSITIONS = ['KEPALA_DIVISI', 'STAF_DIVISI'];

export const MEMBER_STATUS = {
  AKTIF: { label: 'Aktif', cls: 'text-bg-success' },
  NONAKTIF: { label: 'Nonaktif', cls: 'text-bg-secondary' },
  ALUMNI: { label: 'Alumni', cls: 'text-bg-info' },
};

// 2026/2027 -> 2027/2028
export const nextPeriode = (p) => {
  const a = Number(String(p || '').split('/')[0]);
  return Number.isFinite(a) && a > 0 ? `${a + 1}/${a + 2}` : '';
};

export const ACTIVITY_STATUS = {
  RENCANA: { label: 'Rencana', cls: 'text-bg-secondary' },
  BERJALAN: { label: 'Berjalan', cls: 'text-bg-primary' },
  SELESAI: { label: 'Selesai', cls: 'text-bg-success' },
  BATAL: { label: 'Batal', cls: 'text-bg-danger' },
};

export const TASK_STATUS = {
  BELUM: { label: 'Belum', cls: 'text-bg-secondary' },
  PROSES: { label: 'Proses', cls: 'text-bg-warning' },
  SELESAI: { label: 'Selesai', cls: 'text-bg-success' },
};

// "2026-12-05T00:00:00.000Z" -> "2026-12-05" (untuk <input type="date">)
export const toDateInput = (d) => (d ? String(d).slice(0, 10) : '');

export const fmtRange = (start, end) => {
  if (!start && !end) return 'Tanggal belum ditentukan';
  if (!end || toDateInput(start) === toDateInput(end)) return fmtDate(start || end);
  return `${fmtDate(start)} - ${fmtDate(end)}`;
};

// Tugas terlambat: lewat tenggat dan belum selesai
export const isOverdue = (dueDate, status) =>
  !!dueDate && status !== 'SELESAI' && toDateInput(dueDate) < new Date().toISOString().slice(0, 10);
