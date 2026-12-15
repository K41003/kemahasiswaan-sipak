import { prisma } from '../lib/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity } from '../utils/audit.js';

export const list = asyncHandler(async (req, res) => {
  const items = await prisma.letterCategory.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { submissions: true } } },
  });
  res.json({ items });
});

export const create = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const item = await prisma.letterCategory.create({ data: { name, description: description || null } });
  await logActivity(prisma, { userId: req.user.id, action: 'TAMBAH_KATEGORI', entity: 'LetterCategory', entityId: item.id, detail: name, ip: req.ip });
  res.status(201).json({ message: 'Jenis surat berhasil ditambahkan.', item });
});

export const update = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, description } = req.body;
  if (!(await prisma.letterCategory.findUnique({ where: { id } }))) throw new HttpError(404, 'Jenis surat tidak ditemukan.');
  const item = await prisma.letterCategory.update({ where: { id }, data: { name, description: description || null } });
  await logActivity(prisma, { userId: req.user.id, action: 'UBAH_KATEGORI', entity: 'LetterCategory', entityId: id, detail: name, ip: req.ip });
  res.json({ message: 'Jenis surat berhasil diperbarui.', item });
});

export const remove = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const cat = await prisma.letterCategory.findUnique({ where: { id }, include: { _count: { select: { submissions: true } } } });
  if (!cat) throw new HttpError(404, 'Jenis surat tidak ditemukan.');
  if (cat._count.submissions > 0) throw new HttpError(409, 'Jenis surat sudah dipakai pada pengajuan sehingga tidak dapat dihapus.');
  await prisma.letterCategory.delete({ where: { id } });
  await logActivity(prisma, { userId: req.user.id, action: 'HAPUS_KATEGORI', entity: 'LetterCategory', entityId: id, detail: cat.name, ip: req.ip });
  res.json({ message: 'Jenis surat berhasil dihapus.' });
});
