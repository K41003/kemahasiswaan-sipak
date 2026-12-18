import path from 'path';
import PDFDocument from 'pdfkit';
import { prisma } from '../lib/prisma.js';

export async function list(req, res, next) {
  try {
    const where = req.user.role === 'WAKA3' ? {} : { organizationId: req.user.organizationId };
    const items = await prisma.boardHandover.findMany({
      where,
      include: {
        organization: { select: { id: true, name: true, shortName: true } },
        submittedBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    if (!req.user.organizationId) {
      return res.status(400).json({ message: 'Akun tidak terikat organisasi.' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'File berita acara wajib diunggah.' });
    }

    const { periode, members } = req.body;
    let parsedMembers = [];
    try {
      parsedMembers = typeof members === 'string' ? JSON.parse(members) : members;
    } catch {
      return res.status(400).json({ message: 'Format daftar anggota BPH tidak valid.' });
    }

    if (!Array.isArray(parsedMembers) || parsedMembers.length === 0) {
      return res.status(400).json({ message: 'Minimal satu anggota BPH baru wajib diisi.' });
    }

    for (const m of parsedMembers) {
      if (!m?.name?.trim() || !m?.prodi?.trim() || !m?.nirm?.trim()) {
        return res.status(400).json({ message: 'Setiap anggota wajib memiliki Nama, Prodi, dan NIRM.' });
      }
    }

    const item = await prisma.boardHandover.create({
      data: {
        organizationId: req.user.organizationId,
        submittedById: req.user.id,
        periode: periode.trim(),
        membersJson: parsedMembers.map((m) => ({
          name: m.name.trim(),
          prodi: m.prodi.trim(),
          nirm: m.nirm.trim(),
        })),
        beritaAcaraPath: req.file.path || req.file.filename,
        beritaAcaraName: req.file.originalname,
        status: 'MENUNGGU',
      },
      include: {
        organization: { select: { id: true, name: true, shortName: true } },
      },
    });

    res.status(201).json({ item, message: 'Pengajuan BPH baru berhasil dikirim ke Kemahasiswaan.' });
  } catch (err) {
    next(err);
  }
}

export async function updateStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { status, notes } = req.body;
    const item = await prisma.boardHandover.update({
      where: { id },
      data: { status, notes: notes?.trim() || null },
    });
    res.json({ item, message: `Pengajuan BPH ${status === 'DISETUJUI' ? 'disetujui' : 'ditolak'}.` });
  } catch (err) {
    next(err);
  }
}

export async function downloadBeritaAcara(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.boardHandover.findUnique({ where: { id } });
    if (!item) return res.status(404).json({ message: 'Data tidak ditemukan.' });
    if (req.user.role !== 'WAKA3' && item.organizationId !== req.user.organizationId) {
      return res.status(403).json({ message: 'Akses ditolak.' });
    }
    const filePath = path.isAbsolute(item.beritaAcaraPath)
      ? item.beritaAcaraPath
      : path.resolve('uploads', item.beritaAcaraPath);
    res.download(filePath, item.beritaAcaraName);
  } catch (err) {
    next(err);
  }
}

export async function downloadSK(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.boardHandover.findUnique({
      where: { id },
      include: { organization: true },
    });
    if (!item) return res.status(404).json({ message: 'Data tidak ditemukan.' });
    if (req.user.role !== 'WAKA3' && item.organizationId !== req.user.organizationId) {
      return res.status(403).json({ message: 'Akses ditolak.' });
    }
    if (item.status !== 'DISETUJUI') {
      return res.status(400).json({ message: 'SK hanya tersedia untuk pengajuan yang sudah disetujui.' });
    }

    const members = Array.isArray(item.membersJson) ? item.membersJson : [];
    const skNumber = `SK-BPH/${String(item.id).padStart(3, '0')}/${new Date(item.updatedAt).getFullYear()}`;
    const doc = new PDFDocument({ size: 'A4', margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="SK-Kepengurusan-${item.periode.replace(/[^\w-]/g, '_')}.pdf"`);
    doc.pipe(res);

    doc.fontSize(14).font('Helvetica-Bold').text('SURAT KEPUTUSAN', { align: 'center' });
    doc.fontSize(11).font('Helvetica-Bold').text(`Nomor: ${skNumber}`, { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(11).font('Helvetica-Bold').text('TENTANG', { align: 'center' });
    doc.text(`PENGESAHAN BADAN PENGURUS HARIAN (BPH) ${item.organization?.name?.toUpperCase() || ''}`, { align: 'center' });
    doc.text(`PERIODE ${item.periode}`, { align: 'center' });
    doc.moveDown(1.2);

    doc.fontSize(10).font('Helvetica').text(
      `Berdasarkan Berita Acara Serah Terima Kepengurusan yang telah diajukan oleh ${item.organization?.name || 'Organisasi Mahasiswa'} dan disetujui oleh Wakil Ketua III Bidang Kemahasiswaan, dengan ini menetapkan susunan Badan Pengurus Harian (BPH) periode ${item.periode} sebagai berikut:`,
      { align: 'justify' }
    );
    doc.moveDown(1);

    // Table header
    const startX = 50;
    let y = doc.y;
    doc.font('Helvetica-Bold').fontSize(10);
    doc.text('No', startX, y, { width: 30 });
    doc.text('Nama Lengkap', startX + 35, y, { width: 190 });
    doc.text('Program Studi', startX + 230, y, { width: 160 });
    doc.text('NIRM', startX + 395, y, { width: 100 });
    y += 18;
    doc.moveTo(startX, y - 3).lineTo(545, y - 3).stroke();

    doc.font('Helvetica').fontSize(10);
    members.forEach((m, idx) => {
      if (y > 720) {
        doc.addPage();
        y = 50;
      }
      doc.text(`${idx + 1}.`, startX, y, { width: 30 });
      doc.text(m.name || '-', startX + 35, y, { width: 190 });
      doc.text(m.prodi || '-', startX + 230, y, { width: 160 });
      doc.text(m.nirm || '-', startX + 395, y, { width: 100 });
      y += 20;
    });

    doc.y = y + 20;
    doc.text(`Ditetapkan pada tanggal: ${new Date(item.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, { align: 'right' });
    doc.moveDown(0.5);
    doc.font('Helvetica-Bold').text('Wakil Ketua III Bidang Kemahasiswaan', { align: 'right' });
    doc.moveDown(3);
    doc.font('Helvetica').text('( Disetujui Secara Elektronik )', { align: 'right' });

    doc.end();
  } catch (err) {
    next(err);
  }
}
