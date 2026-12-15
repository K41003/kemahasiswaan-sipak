# Rencana Pengembangan Fitur Baru (SIPAK Kemahasiswaan)

Dokumen ini merangkum rencana implementasi 4 modul baru secara bertahap, dimulai dari fondasi kepengurusan per periode hingga modul rapat.

---

## Urutan Prioritas & Fase Implementasi

### Fase 1: Anggota & Pengurus per Periode (Fondasi)
Modul ini menjadi dasar bagi penanggung jawab proker, kepanitiaan, bendahara/keuangan, dan absensi rapat.

**1. Skema Database (`backend/prisma/schema.prisma`)**
- `Period`: periode kepengurusan per organisasi (`id`, `organizationId`, `name` mis. "2025/2026", `startDate`, `endDate`, `isActive`, `handoverNotes`, `handoverAt`).
- `Division`: divisi/bidang dalam organisasi pada suatu periode (`id`, `periodId`, `name`, `description`).
- `Member`: data anggota organisasi (`id`, `organizationId`, `nim`, `name`, `email`, `phone`, `angkatan`, `status`).
- `PeriodAssignment` (Pengurus per periode): relasi anggota ke periode, divisi, dan jabatan (`id`, `periodId`, `memberId`, `divisionId`, `positionTitle`, `isCore` untuk BPH).
- **Akun Tambahan (`User` & `Role`)**:
  - Perluas `Role` atau tambah `orgRole` (mis. `KETUA`, `SEKRETARIS`, `BENDAHARA`) pada `User` yang terhubung ke `Organization`, sehingga sekretaris dan bendahara dapat login dengan hak akses terpisah.
  - Fitur serah terima kepengurusan: menonaktifkan periode lama, mengaktifkan periode baru, dan memindahkan/menonaktifkan akses akun pengurus lama.

**2. Backend API**
- `GET/POST/PATCH /api/periods` & endpoint serah terima (`POST /api/periods/:id/handover`).
- `GET/POST/PATCH/DELETE /api/divisions`.
- `GET/POST/PATCH/DELETE /api/members` & penempatan pengurus per periode.
- Manajemen akun pengurus organisasi (tambah/nonaktifkan akun sekretaris & bendahara oleh admin/ketua).

**3. Frontend**
- Halaman Manajemen Periode & Serah Terima.
- Halaman Data Anggota, Divisi, & Struktur Pengurus per Periode.
- Pengaturan Akun Pengurus (Ketua, Sekretaris, Bendahara).

---

### Fase 2: Program Kerja & Kegiatan
Mengelola proker per divisi, kepanitiaan, tugas dengan tenggat & progres, serta menautkan surat (`LetterSubmission`) yang sudah ada.

**1. Skema Database**
- `WorkProgram` (Proker): `id`, `periodId`, `divisionId`, `name`, `description`, `targetDate`, `status`.
- `Activity` (Kegiatan): `id`, `workProgramId` (opsional jika kegiatan insidental), `periodId`, `name`, `description`, `startDate`, `endDate`, `location`, `status`.
- `ActivityCommittee` (Kepanitiaan): `id`, `activityId`, `memberId`, `role` (Ketua Pelaksana, Sekretaris, Bendahara, Sie, dll.).
- `ActivityTask` (Tugas): `id`, `activityId`, `assigneeId` (ke `Member`), `title`, `description`, `dueDate`, `progress` (0–100), `status`.
- **Relasi Surat**: tambah `activityId` (nullable) pada `LetterSubmission` agar surat yang sudah ada atau baru dibuat bisa ditautkan ke kegiatan tertentu.

**2. Backend API**
- CRUD `/api/work-programs`, `/api/activities`, `/api/activities/:id/committee`, `/api/activities/:id/tasks`.
- Endpoint penautan surat: `PATCH /api/submissions/:id/link-activity` (atau melalui form/detail pengajuan surat).

**3. Frontend**
- Halaman Program Kerja per Divisi.
- Halaman Daftar & Detail Kegiatan (tab: Ringkasan, Kepanitiaan, Tugas & Progres, Surat Terkait).
- Pemilih kegiatan pada form/detail `LetterSubmission`.

---

### Fase 3: Keuangan per Kegiatan (Bahan LPJ)
Mencatat anggaran, pemasukan, pengeluaran, dan bukti transaksi per kegiatan.

**1. Skema Database**
- `ActivityBudget` / `FinanceTransaction`:
  - `id`, `activityId`, `type` (`BUDGET` / `INCOME` / `EXPENSE`), `category`, `description`, `amount`, `transactionDate`, `receiptPath` (path file bukti), `createdById`.

**2. Backend API**
- `GET/POST/PATCH/DELETE /api/activities/:id/finances` (mendukung upload bukti transaksi menggunakan middleware upload yang sudah ada).
- `GET /api/activities/:id/finances/summary` (total anggaran, pemasukan, pengeluaran, saldo, dan daftar bukti siap untuk bahan LPJ).

**3. Frontend**
- Tab Keuangan pada Detail Kegiatan: ringkasan anggaran vs realisasi, tabel transaksi pemasukan/pengeluaran, upload & preview bukti.
- Ekspor/ringkasan keuangan per kegiatan atau per periode untuk keperluan LPJ.

---

### Fase 4: Rapat (Jadwal, Absensi, Notulensi)
Mengelola jadwal rapat organisasi/kegiatan, daftar hadir anggota, dan notulensi.

**1. Skema Database**
- `Meeting`: `id`, `periodId`, `activityId` (opsional, jika rapat kepanitiaan), `title`, `agenda`, `scheduledAt`, `location`, `minutes` (notulensi), `status`.
- `MeetingAttendance`: `id`, `meetingId`, `memberId`, `status` (`HADIR`, `IZIN`, `SAKIT`, `ALPHA`), `notes`.

**2. Backend API**
- CRUD `/api/meetings`.
- `POST/PUT /api/meetings/:id/attendance` (input absensi massal/per anggota).
- `PATCH /api/meetings/:id/minutes` (simpan notulensi).

**3. Frontend**
- Halaman Daftar & Jadwal Rapat.
- Halaman Detail Rapat: informasi jadwal & agenda, form absensi anggota, dan editor notulensi.
