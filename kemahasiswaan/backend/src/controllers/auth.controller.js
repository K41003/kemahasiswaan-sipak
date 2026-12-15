import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity } from '../utils/audit.js';

const DUMMY_HASH = bcrypt.hashSync('tidak-dipakai', 10); // mencegah timing attack saat email tidak ditemukan

export const toUserDto = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  organizationId: u.organizationId,
  organization: u.organization
    ? { id: u.organization.id, name: u.organization.name, shortName: u.organization.shortName, periode: u.organization.periode }
    : null,
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email }, include: { organization: true } });
  const ok = await bcrypt.compare(password, user?.password || DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Email atau password salah.');
  if (!user.isActive) throw new HttpError(403, 'Akun dinonaktifkan. Hubungi Waka III Bidang Kemahasiswaan.');
  if (user.role === 'KETUA_BPH' && !user.organization?.isActive) {
    throw new HttpError(403, 'Organisasi Anda sedang dinonaktifkan.');
  }

  const token = jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
  await logActivity(prisma, { userId: user.id, action: 'LOGIN', entity: 'User', entityId: user.id, ip: req.ip });
  res.json({ token, user: toUserDto(user) });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ user: toUserDto(req.user) });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, email } = req.body;
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: { name, email },
    include: { organization: true },
  });
  await logActivity(prisma, { userId: req.user.id, action: 'UPDATE_PROFIL', entity: 'User', entityId: req.user.id, ip: req.ip });
  res.json({ message: 'Profil berhasil diperbarui.', user: toUserDto(user) });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!(await bcrypt.compare(currentPassword, user.password))) throw new HttpError(400, 'Password saat ini salah.');
  await prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(newPassword, 10) } });
  await logActivity(prisma, { userId: user.id, action: 'UBAH_PASSWORD', entity: 'User', entityId: user.id, ip: req.ip });
  res.json({ message: 'Password berhasil diubah.' });
});
