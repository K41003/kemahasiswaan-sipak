import path from 'path';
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
