import { prisma } from '../lib/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity } from '../utils/audit.js';
import fs from 'fs';
import path from 'path';

export const list = asyncHandler(async (req, res) => {
  const { categoryId } = req.query;
  const where = {};
  if (categoryId) where.categoryId = Number(categoryId);
  const items = await prisma.letterTemplate.findMany({
    where,
    orderBy: { name: 'asc' },
    include: { category: { select: { id: true, name: true } } },
  });
  res.json({ items });
});

export const download = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const template = await prisma.letterTemplate.findUnique({ where: { id } });
  if (!template) throw new HttpError(404, 'Template tidak ditemukan.');

  const filePath = path.join(process.env.UPLOAD_DIR || 'uploads', 'templates', template.storedName);
  if (!fs.existsSync(filePath)) throw new HttpError(404, 'File template tidak ditemukan di server.');

  res.download(filePath, template.fileName);
});

export const create = asyncHandler(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'File template wajib diunggah.');
  const { categoryId, name, description, numberPrefix } = req.body;

  if (!categoryId) throw new HttpError(400, 'Kategori wajib dipilih.');
  if (!name?.trim()) throw new HttpError(400, 'Nama template wajib diisi.');

  const cat = await prisma.letterCategory.findUnique({ where: { id: Number(categoryId) } });
  if (!cat) throw new HttpError(404, 'Kategori tidak ditemukan.');

  const item = await prisma.letterTemplate.create({
    data: {
      categoryId: Number(categoryId),
      name: name.trim(),
      description: description?.trim() || null,
      numberPrefix: numberPrefix?.trim() || null,
      fileName: req.file.originalname,
      storedName: req.file.filename,
    },
  });

  await logActivity(prisma, { userId: req.user.id, action: 'TAMBAH_TEMPLATE', entity: 'LetterTemplate', entityId: item.id, detail: item.name, ip: req.ip });
  res.status(201).json({ message: 'Template berhasil ditambahkan.', item });
});

export const remove = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const template = await prisma.letterTemplate.findUnique({ where: { id } });
  if (!template) throw new HttpError(404, 'Template tidak ditemukan.');

  await prisma.letterTemplate.delete({ where: { id } });

  const filePath = path.join(process.env.UPLOAD_DIR || 'uploads', 'templates', template.storedName);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  await logActivity(prisma, { userId: req.user.id, action: 'HAPUS_TEMPLATE', entity: 'LetterTemplate', entityId: id, detail: template.name, ip: req.ip });
  res.json({ message: 'Template berhasil dihapus.' });
});