import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity } from '../utils/audit.js';

export const list = asyncHandler(async (req, res) => {
  const orgs = await prisma.organization.findMany({
    orderBy: { name: 'asc' },
    include: {
      _count: { select: { submissions: true } },
      users: { where: { role: 'KETUA_BPH', isActive: true }, select: { id: true, name: true, email: true } },
    },
  });
  res.json({ items: orgs.map(({ users, ...o }) => ({ ...o, ketua: users[0] || null })) });
});

export const create = asyncHandler(async (req, res) => {
  const { name, shortName, description, periode, ketuaName, ketuaEmail, ketuaPassword } = req.body;
  const wantsKetua = ketuaName || ketuaEmail || ketuaPassword;
  if (wantsKetua && !(ketuaName && ketuaEmail && ketuaPassword)) {
    throw new HttpError(422, 'Nama, email, dan password Ketua BPH harus diisi lengkap.');
  }
  if (ketuaPassword && ketuaPassword.length < 8) throw new HttpError(422, 'Password Ketua BPH minimal 8 karakter.');

  const org = await prisma.$transaction(async (tx) => {
    const o = await tx.organization.create({
      data: { name, shortName: shortName || null, description: description || null, periode },
    });
    if (wantsKetua) {
      await tx.user.create({
        data: {
          name: ketuaName,
          email: ketuaEmail.toLowerCase(),
          password: await bcrypt.hash(ketuaPassword, 10),
          role: 'KETUA_BPH',
          organizationId: o.id,
        },
      });
    }
    await logActivity(tx, { userId: req.user.id, action: 'TAMBAH_ORGANISASI', entity: 'Organization', entityId: o.id, detail: name, ip: req.ip });
    return o;
  });
  res.status(201).json({ message: 'Organisasi berhasil ditambahkan.', organization: org });
});

export const update = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, shortName, description, periode, isActive } = req.body;
  const exists = await prisma.organization.findUnique({ where: { id } });
  if (!exists) throw new HttpError(404, 'Organisasi tidak ditemukan.');
  const org = await prisma.organization.update({
    where: { id },
    data: {
      name,
      shortName: shortName || null,
      description: description || null,
      periode,
      ...(typeof isActive === 'boolean' ? { isActive } : {}),
    },
  });
  await logActivity(prisma, { userId: req.user.id, action: 'UBAH_ORGANISASI', entity: 'Organization', entityId: id, detail: name, ip: req.ip });
  res.json({ message: 'Data organisasi berhasil diperbarui.', organization: org });
});

// Satu organisasi hanya punya satu Ketua BPH aktif: akun aktif sebelumnya dinonaktifkan
export const createKetua = asyncHandler(async (req, res) => {
  const organizationId = Number(req.params.id);
  const { name, email, password } = req.body;
  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!org) throw new HttpError(404, 'Organisasi tidak ditemukan.');

  const user = await prisma.$transaction(async (tx) => {
    await tx.user.updateMany({
      where: { organizationId, role: 'KETUA_BPH', isActive: true },
      data: { isActive: false },
    });
    const u = await tx.user.create({
      data: { name, email, password: await bcrypt.hash(password, 10), role: 'KETUA_BPH', organizationId },
    });
    await logActivity(tx, { userId: req.user.id, action: 'BUAT_AKUN_KETUA', entity: 'User', entityId: u.id, detail: `${org.name}: ${email}`, ip: req.ip });
    return u;
  });
  res.status(201).json({ message: 'Akun Ketua BPH baru berhasil dibuat. Akun sebelumnya dinonaktifkan.', userId: user.id });
});

export const updateAccount = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, email, isActive, password } = req.body;
  const u = await prisma.user.findFirst({ where: { id, role: 'KETUA_BPH' } });
  if (!u) throw new HttpError(404, 'Akun Ketua BPH tidak ditemukan.');

  const data = {};
  if (name) data.name = name;
  if (email) data.email = email;
  if (typeof isActive === 'boolean') data.isActive = isActive;
  if (password) data.password = await bcrypt.hash(password, 10);

  await prisma.$transaction(async (tx) => {
    if (data.isActive === true && !u.isActive) {
      await tx.user.updateMany({
        where: { organizationId: u.organizationId, role: 'KETUA_BPH', isActive: true, id: { not: u.id } },
        data: { isActive: false },
      });
    }
    await tx.user.update({ where: { id }, data });
    await logActivity(tx, { userId: req.user.id, action: password ? 'RESET_PASSWORD_KETUA' : 'UBAH_AKUN_KETUA', entity: 'User', entityId: id, detail: u.email, ip: req.ip });
  });
  res.json({ message: 'Akun berhasil diperbarui.' });
});
