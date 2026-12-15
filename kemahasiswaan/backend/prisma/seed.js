// Mengisi database dengan data uji coba. AMAN dijalankan ulang: seluruh data lama dihapus.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(__dirname, '../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const daysAgo = (d, hours = 0) => new Date(Date.now() - d * 86400000 + hours * 3600000);

// PDF minimal yang valid (hanya ASCII) agar fitur unduh dokumen bisa diuji
function buildPdf(title) {
  const text = title.replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, '');
  const stream = `BT /F1 16 Tf 72 760 Td (${text}) Tj ET`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}

async function main() {
  console.log('Membersihkan data lama...');
  await prisma.activityLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.letterReview.deleteMany();
  await prisma.letterDocument.deleteMany();
  await prisma.letterSubmission.deleteMany();
  await prisma.letterCategory.deleteMany();
  await prisma.activityTask.deleteMany();
  await prisma.activityCommittee.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.boardAssignment.deleteMany();
  await prisma.member.deleteMany();
  await prisma.division.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const hash = (p) => bcrypt.hash(p, 10);

  const waka = await prisma.user.create({
    data: { name: 'Dr. Ahmad Fauzi, M.T.', email: 'waka3@kampus.ac.id', password: await hash('Admin123!'), role: 'WAKA3' },
  });

  const orgDefs = [
    { name: 'Badan Eksekutif Mahasiswa', shortName: 'BEM', ketua: ['Rizky Pratama', 'ketua.bem@kampus.ac.id'], desc: 'Lembaga eksekutif tingkat universitas.' },
    { name: 'Himpunan Mahasiswa Teknik Informatika', shortName: 'HIMATIF', ketua: ['Nadia Safitri', 'ketua.himatif@kampus.ac.id'], desc: 'Himpunan mahasiswa program studi Teknik Informatika.' },
    { name: 'UKM Paduan Suara', shortName: 'UKM PS', ketua: ['Bagas Wicaksono', 'ketua.paduansuara@kampus.ac.id'], desc: 'Unit kegiatan mahasiswa bidang seni suara.' },
    { name: 'UKM Mahasiswa Pecinta Alam', shortName: 'MAPALA', ketua: ['Dewi Anggraini', 'ketua.mapala@kampus.ac.id'], desc: 'Unit kegiatan mahasiswa bidang pecinta alam.' },
  ];
  const orgs = [];
  for (const d of orgDefs) {
    const org = await prisma.organization.create({
      data: { name: d.name, shortName: d.shortName, description: d.desc, periode: '2026/2027' },
    });
    const ketua = await prisma.user.create({
      data: { name: d.ketua[0], email: d.ketua[1], password: await hash('Ketua123!'), role: 'KETUA_BPH', organizationId: org.id },
    });
    orgs.push({ org, ketua });
  }

  // Anggota, divisi, dan kepengurusan contoh (periode berjalan + satu periode sebelumnya untuk riwayat)
  const divNames = ['Humas', 'Acara', 'Dokumentasi', 'Kaderisasi'];
  const people = [
    'Andi Saputra', 'Bunga Lestari', 'Cahyo Nugroho', 'Dinda Maharani', 'Eko Prasetyo', 'Farah Aulia',
    'Galih Ramadhan', 'Hana Permata', 'Irfan Hakim', 'Jihan Kusuma', 'Kevin Santoso', 'Lestari Wulandari',
  ];
  let nimSeq = 2201001;
  const actsByOrg = [];
  for (const { org, ketua } of orgs) {
    const divs = [];
    for (const n of divNames) divs.push(await prisma.division.create({ data: { organizationId: org.id, name: n } }));

    const members = [];
    const ketuaMember = await prisma.member.create({
      data: { organizationId: org.id, name: ketua.name, nim: String(nimSeq++), email: ketua.email, major: 'Teknik Informatika', angkatan: 2022, status: 'AKTIF' },
    });
    members.push(ketuaMember);
    for (let i = 0; i < people.length; i++) {
      members.push(
        await prisma.member.create({
          data: {
            organizationId: org.id,
            name: people[i],
            nim: String(nimSeq++),
            major: i % 3 === 0 ? 'Sistem Informasi' : 'Teknik Informatika',
            angkatan: 2022 + (i % 3),
            status: i === 11 ? 'ALUMNI' : 'AKTIF',
          },
        })
      );
    }

    // [indeks anggota, jabatan, indeks divisi]
    const board = [
      [0, 'KETUA', null], [1, 'WAKIL_KETUA', null], [2, 'SEKRETARIS', null], [3, 'BENDAHARA', null],
      [4, 'KEPALA_DIVISI', 0], [5, 'STAF_DIVISI', 0], [6, 'KEPALA_DIVISI', 1], [7, 'STAF_DIVISI', 1],
      [8, 'KEPALA_DIVISI', 2], [9, 'STAF_DIVISI', 3],
    ];
    for (const [mi, position, di] of board) {
      await prisma.boardAssignment.create({
        data: { organizationId: org.id, memberId: members[mi].id, periode: org.periode, position, divisionId: di == null ? null : divs[di].id },
      });
    }
    // Riwayat periode sebelumnya: anggota alumni pernah menjadi ketua
    await prisma.boardAssignment.create({
      data: { organizationId: org.id, memberId: members[12].id, periode: '2025/2026', position: 'KETUA' },
    });
    await prisma.boardAssignment.create({
      data: { organizationId: org.id, memberId: members[2].id, periode: '2025/2026', position: 'SEKRETARIS' },
    });
    // Kegiatan contoh lengkap dengan panitia dan tugas
    const D = (offset) => new Date(Date.now() + offset * 86400000);
    const a1 = await prisma.activity.create({
      data: {
        organizationId: org.id, periode: org.periode, title: 'Seminar Nasional', description: 'Seminar tingkat nasional dengan narasumber dari industri.',
        divisionId: divs[1].id, picMemberId: members[6].id, startDate: D(30), endDate: D(30), location: 'Aula Utama', status: 'BERJALAN',
      },
    });
    const a2 = await prisma.activity.create({
      data: {
        organizationId: org.id, periode: org.periode, title: 'Bakti Sosial dan Lingkungan', divisionId: divs[0].id, picMemberId: members[4].id,
        startDate: D(75), endDate: D(76), location: 'Desa binaan', status: 'RENCANA',
      },
    });
    await prisma.activity.create({
      data: { organizationId: org.id, periode: org.periode, title: 'Orientasi Anggota Baru', startDate: D(-20), endDate: D(-19), status: 'SELESAI', picMemberId: members[1].id },
    });
    for (const [mi, role] of [[6, 'Ketua Panitia'], [2, 'Sekretaris'], [3, 'Bendahara'], [7, 'Anggota Acara'], [8, 'Anggota Dokumentasi']]) {
      await prisma.activityCommittee.create({ data: { activityId: a1.id, memberId: members[mi].id, role } });
    }
    const taskDefs = [
      ['Menyusun proposal kegiatan', 2, -10, 'SELESAI'], ['Mengurus surat izin dan peminjaman aula', 2, 5, 'PROSES'],
      ['Menghubungi narasumber', 6, 7, 'PROSES'], ['Menyusun rundown acara', 7, 12, 'BELUM'],
      ['Mendesain materi publikasi', 8, 14, 'BELUM'], ['Menyiapkan RAB dan sponsorship', 3, -3, 'BELUM'],
    ];
    for (const [title, mi, due, status] of taskDefs) {
      await prisma.activityTask.create({ data: { activityId: a1.id, title, assigneeId: members[mi].id, dueDate: D(due), status } });
    }
    await prisma.activityTask.create({ data: { activityId: a2.id, title: 'Survei lokasi', assigneeId: members[4].id, dueDate: D(30), status: 'BELUM' } });
    actsByOrg.push([a1, a2]);
  }

  const catNames = [
    ['Permohonan Izin Kegiatan', 'Surat permohonan izin pelaksanaan kegiatan'],
    ['Proposal Kegiatan', 'Proposal kegiatan organisasi'],
    ['Peminjaman Fasilitas', 'Surat peminjaman ruangan, aula, atau peralatan'],
    ['Surat Undangan', 'Undangan narasumber atau pejabat kampus'],
    ['Laporan Pertanggungjawaban (LPJ)', 'LPJ kegiatan yang telah dilaksanakan'],
    ['Surat Rekomendasi', 'Rekomendasi keikutsertaan lomba atau kegiatan eksternal'],
    ['Lainnya', 'Jenis surat lain'],
  ];
  const cats = [];
  for (const [name, description] of catNames) cats.push(await prisma.letterCategory.create({ data: { name, description } }));

  // [orgIdx, catIdx, nomor, perihal, tujuan, status, hariLalu, versi, [ [aksi, catatan, jamSetelahPengajuan] ]]
  const defs = [
    [0, 0, '001/BEM/XII/2026', 'Permohonan Izin Kegiatan Seminar Nasional', 'Wakil Ketua III Bidang Kemahasiswaan', 'DISETUJUI', 40, 1, [['MULAI_PERIKSA', null, 3], ['SETUJU', 'Disetujui. Mohon laporkan hasil kegiatan.', 20]]],
    [0, 1, '002/BEM/XII/2026', 'Proposal Kegiatan Pelatihan Kepemimpinan', 'Wakil Ketua III Bidang Kemahasiswaan', 'MEMERLUKAN_REVISI', 5, 1, [['MULAI_PERIKSA', null, 2], ['REVISI', 'Rincian anggaran pada halaman 4 belum sesuai. Mohon perbaiki dan lampirkan RAB terbaru.', 26]]],
    [0, 2, '003/BEM/XII/2026', 'Peminjaman Aula Utama untuk Orientasi Organisasi', 'Wakil Ketua III Bidang Kemahasiswaan', 'MENUNGGU_PEMERIKSAAN', 1, 1, []],
    [1, 0, '010/HIMATIF/XII/2026', 'Permohonan Izin Hackathon Mahasiswa', 'Wakil Ketua III Bidang Kemahasiswaan', 'SEDANG_DIPERIKSA', 2, 1, [['MULAI_PERIKSA', null, 5]]],
    [1, 4, '011/HIMATIF/XI/2026', 'LPJ Kegiatan Workshop Pemrograman Web', 'Wakil Ketua III Bidang Kemahasiswaan', 'DISETUJUI', 25, 1, [['MULAI_PERIKSA', null, 4], ['SETUJU', 'LPJ lengkap dan sesuai.', 30]]],
    [1, 3, '012/HIMATIF/XI/2026', 'Surat Undangan Narasumber Seminar Teknologi', 'Wakil Ketua III Bidang Kemahasiswaan', 'DITOLAK', 15, 1, [['MULAI_PERIKSA', null, 6], ['TOLAK', 'Tanggal kegiatan bertabrakan dengan masa ujian akhir semester. Ajukan kembali dengan jadwal baru.', 28]]],
    [2, 5, '005/UKMPS/X/2026', 'Surat Rekomendasi Mengikuti Lomba Paduan Suara Nasional', 'Panitia Lomba Paduan Suara Nasional', 'DISETUJUI', 60, 1, [['MULAI_PERIKSA', null, 2], ['SETUJU', 'Disetujui.', 10]]],
    [2, 1, '006/UKMPS/XII/2026', 'Proposal Pentas Seni Akhir Tahun', 'Wakil Ketua III Bidang Kemahasiswaan', 'MENUNGGU_PEMERIKSAAN', 0, 1, []],
    [3, 0, '021/MAPALA/XII/2026', 'Permohonan Izin Pendakian Bersama dan Bakti Lingkungan', 'Wakil Ketua III Bidang Kemahasiswaan', 'MENUNGGU_PEMERIKSAAN', 8, 2, [['MULAI_PERIKSA', null, 3], ['REVISI', 'Lampirkan daftar peserta dan surat izin orang tua.', 24]]],
    [3, 4, '019/MAPALA/IX/2026', 'LPJ Kegiatan Pendidikan Dasar Anggota Baru', 'Wakil Ketua III Bidang Kemahasiswaan', 'DISETUJUI', 90, 1, [['MULAI_PERIKSA', null, 4], ['SETUJU', 'LPJ diterima.', 48]]],
  ];

  for (const [oi, ci, number, subject, destination, status, ago, versions, reviews] of defs) {
    const { org, ketua } = orgs[oi];
    const submittedAt = daysAgo(ago);
    const final = ['DISETUJUI', 'DITOLAK'].includes(status);
    const lastReview = reviews[reviews.length - 1];
    const s = await prisma.letterSubmission.create({
      data: {
        organizationId: org.id,
        categoryId: cats[ci].id,
        submittedById: ketua.id,
        letterNumber: number,
        letterDate: daysAgo(ago + 1),
        subject,
        destination,
        notes: 'Data uji coba (seed).',
        status,
        submittedAt,
        decidedAt: final && lastReview ? new Date(submittedAt.getTime() + lastReview[2] * 3600000) : null,
        decidedById: final ? waka.id : null,
      },
    });

    for (let v = 1; v <= versions; v++) {
      const stored = `${crypto.randomUUID()}.pdf`;
      fs.writeFileSync(path.join(uploadDir, stored), buildPdf(`Dokumen contoh - ${subject} (v${v})`));
      await prisma.letterDocument.create({
        data: {
          submissionId: s.id,
          version: v,
          originalName: `${number.replace(/\//g, '-')}-v${v}.pdf`,
          storedName: stored,
          mimeType: 'application/pdf',
          size: fs.statSync(path.join(uploadDir, stored)).size,
          uploadedById: ketua.id,
          createdAt: new Date(submittedAt.getTime() + (v - 1) * 36 * 3600000),
        },
      });
    }
    for (const [action, note, hours] of reviews) {
      await prisma.letterReview.create({
        data: { submissionId: s.id, reviewerId: waka.id, action, note, createdAt: new Date(submittedAt.getTime() + hours * 3600000) },
      });
    }
    await prisma.activityLog.create({
      data: { userId: ketua.id, action: 'AJUKAN_SURAT', entity: 'LetterSubmission', entityId: String(s.id), detail: subject, createdAt: submittedAt },
    });

    // Notifikasi untuk pengajuan yang sudah diputuskan / perlu revisi
    const notifMap = { DISETUJUI: 'Surat disetujui', MEMERLUKAN_REVISI: 'Surat memerlukan revisi', DITOLAK: 'Surat ditolak' };
    if (notifMap[status]) {
      await prisma.notification.create({
        data: { userId: ketua.id, title: notifMap[status], message: `Status surat "${subject}": ${notifMap[status].toLowerCase()}.`, link: `/pengajuan/${s.id}`, isRead: ago > 20, createdAt: new Date(submittedAt.getTime() + 30 * 3600000) },
      });
    }
    if (['MENUNGGU_PEMERIKSAAN', 'SEDANG_DIPERIKSA'].includes(status)) {
      await prisma.notification.create({
        data: { userId: waka.id, title: 'Pengajuan surat baru', message: `${org.name} mengajukan surat "${subject}".`, link: `/pengajuan/${s.id}`, isRead: false, createdAt: submittedAt },
      });
    }
  }

  // Tautkan surat izin/proposal contoh ke kegiatan
  const linkMap = [['001/BEM/XII/2026', 0], ['002/BEM/XII/2026', 0], ['010/HIMATIF/XII/2026', 1], ['021/MAPALA/XII/2026', 3]];
  for (const [number, oi] of linkMap) {
    await prisma.letterSubmission.updateMany({ where: { letterNumber: number }, data: { activityId: actsByOrg[oi][0].id } });
  }

  console.log('\nSeed selesai. Akun uji coba:');
  console.log('  Waka III   : waka3@kampus.ac.id            / Admin123!');
  orgDefs.forEach((d) => console.log(`  ${d.shortName.padEnd(10)} : ${d.ketua[1].padEnd(32)} / Ketua123!`));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
