# SIPAK - Sistem Informasi Pelayanan Administrasi Organisasi Kemahasiswaan

Aplikasi web untuk pengajuan, pemeriksaan, revisi, dan pengarsipan surat organisasi kemahasiswaan kepada Waka III.

- **Frontend:** React.js + Vite, Bootstrap 5, React Router, Axios, Lucide React (JavaScript + JSX)
- **Backend:** Node.js, Express.js, Prisma ORM (JavaScript ES Modules)
- **Database:** MySQL
- **Keamanan:** bcrypt, JWT, role-based access control, validasi input (express-validator), validasi file

## Prasyarat

- Node.js 18 atau lebih baru
- MySQL 8 (atau MariaDB 10.5+) yang sedang berjalan

## 1. Konfigurasi database

Buat database kosong:

```sql
CREATE DATABASE kemahasiswaan CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## 2. Menjalankan backend

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Edit `.env`: sesuaikan `DATABASE_URL` (user, password, nama database) dan ganti `JWT_SECRET` dengan string acak panjang.

```bash
npx prisma db push          # membuat seluruh tabel
npm run seed                # mengisi data uji coba
npm run dev                 # API di http://localhost:5000/api
```

Cek: buka `http://localhost:5000/api/health` (harus menampilkan `{"status":"ok"}`).

## 3. Menjalankan frontend

Di terminal lain:

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Vite meneruskan permintaan `/api` ke `http://localhost:5000` secara otomatis.

## Akun uji coba (dari seed)

| Peran | Email | Password |
|---|---|---|
| Waka III | waka3@kampus.ac.id | Admin123! |
| Ketua BPH BEM | ketua.bem@kampus.ac.id | Ketua123! |
| Ketua BPH HIMATIF | ketua.himatif@kampus.ac.id | Ketua123! |
| Ketua BPH UKM Paduan Suara | ketua.paduansuara@kampus.ac.id | Ketua123! |
| Ketua BPH MAPALA | ketua.mapala@kampus.ac.id | Ketua123! |

Seed memuat 10 pengajuan contoh dengan semua status, termasuk dokumen PDF contoh sehingga fitur unduh bisa langsung diuji. Menjalankan `npm run seed` ulang akan menghapus dan mengisi ulang seluruh data.

## Skenario pengujian cepat

1. Login sebagai **ketua.bem** → *Ajukan Surat* → isi formulir, unggah PDF/DOCX → status "Menunggu pemeriksaan".
2. Login sebagai **waka3** → notifikasi muncul → buka detail (status otomatis menjadi "Sedang diperiksa") → *Minta Revisi* dengan catatan.
3. Kembali sebagai **ketua.bem** → baca catatan revisi → unggah dokumen baru (versi 2).
4. Sebagai **waka3** → *Setujui* → sebagai ketua, dokumen dapat diunduh; surat masuk **Arsip Digital**.
5. Login **ketua.himatif**, lalu coba buka pengajuan milik BEM → ditolak (404), karena data organisasi lain tidak dapat diakses.

## Struktur folder

```
backend/
  prisma/schema.prisma, seed.js
  uploads/                 # dokumen (privat, tidak di-serve statis)
  src/
    config/ lib/ utils/ middleware/ controllers/ routes/
    app.js server.js
frontend/
  src/
    api/ context/ components/ layouts/ pages/ utils/
docs/ERD.md
```

## Ringkasan REST API (`/api`)

| Method | Endpoint | Akses |
|---|---|---|
| POST | /auth/login | publik |
| GET | /auth/me | login |
| PUT | /auth/profile, /auth/password | login |
| GET | /dashboard | login (isi sesuai peran) |
| GET | /submissions (filter: q, status, categoryId, organizationId, dateFrom, dateTo, arsip, page) | login (Ketua BPH otomatis dibatasi organisasinya) |
| POST | /submissions (multipart) | Ketua BPH |
| GET | /submissions/:id | login (dengan pembatasan organisasi) |
| POST | /submissions/:id/revision (multipart) | Ketua BPH |
| POST | /submissions/:id/review {action: MULAI_PERIKSA/SETUJU/REVISI/TOLAK, note} | Waka III |
| GET | /submissions/:id/documents/:docId/download | login (dengan pembatasan organisasi) |
| GET/POST/PUT/DELETE | /categories | GET: login; lainnya: Waka III |
| GET/POST/PUT | /organizations, POST /organizations/:id/ketua, PUT /accounts/:id | Waka III |
| GET/PUT | /notifications, /notifications/:id/read, /notifications/read-all | login |
| GET | /reports/summary, /activity-logs | Waka III |

## Aturan bisnis yang diterapkan

- Status: Menunggu pemeriksaan → Sedang diperiksa → (Memerlukan revisi ↔ Menunggu pemeriksaan) → Disetujui / Ditolak. Status akhir tidak dapat diubah.
- Revisi wajib disertai catatan; penolakan wajib disertai alasan.
- Setiap unggahan revisi membuat versi dokumen baru (v1, v2, ...); versi lama tetap tersimpan.
- Setiap tindakan Waka III tersimpan di `letter_reviews` (aksi, catatan, pelaku, waktu) dan `activity_logs`.
- Satu organisasi hanya memiliki satu akun Ketua BPH aktif: membuat/mengaktifkan akun baru menonaktifkan akun aktif sebelumnya.

## Keamanan

- Password di-hash dengan bcrypt; JWT diverifikasi di setiap request dan status akun dicek ke database (akun yang dinonaktifkan langsung kehilangan akses).
- Middleware `authorize(role)` pada setiap endpoint sensitif; pembatasan organisasi dilakukan di sisi server pada query (bukan hanya di UI).
- File: hanya PDF/DOCX, batas ukuran (`MAX_FILE_MB`), pengecekan ekstensi + MIME + magic bytes, nama file di disk diacak (UUID).
- Folder `uploads/` tidak diekspos; unduhan melalui endpoint yang memeriksa hak akses.
- Helmet, CORS dibatasi ke `CLIENT_URL`, rate limit pada login, ukuran body JSON dibatasi.

## Catatan untuk produksi

- Ganti `JWT_SECRET`, hapus kotak "akun uji coba" di `frontend/src/pages/Login.jsx`, dan jangan jalankan seed.
- Gunakan HTTPS dan reverse proxy (Nginx); jalankan `npm run build` di frontend dan layani folder `dist`.
- Token disimpan di `localStorage` (sederhana untuk skala kampus); untuk keamanan lebih tinggi pertimbangkan cookie `HttpOnly`.
- Gunakan `prisma migrate` (bukan `db push`) untuk pengelolaan skema di produksi, dan lakukan backup rutin database serta folder `uploads/`.
