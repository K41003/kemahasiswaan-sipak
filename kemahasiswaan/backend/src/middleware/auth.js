import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, res, next) => {
  const [type, token] = (req.headers.authorization || '').split(' ');
  if (type !== 'Bearer' || !token) throw new HttpError(401, 'Sesi tidak valid. Silakan login kembali.');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, 'Sesi berakhir. Silakan login kembali.');
  }

  // Selalu cek ke database agar akun yang dinonaktifkan langsung kehilangan akses
  const user = await prisma.user.findUnique({
    where: { id: Number(payload.sub) },
    include: { organization: true },
  });
  if (!user || !user.isActive) throw new HttpError(401, 'Akun tidak aktif. Silakan login kembali.');
  if (user.role === 'KETUA_BPH' && !user.organization?.isActive) {
    throw new HttpError(403, 'Organisasi Anda sedang dinonaktifkan.');
  }

  const { password, ...safe } = user;
  req.user = safe;
  next();
});

export const authorize =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.role) ? next() : next(new HttpError(403, 'Anda tidak memiliki hak akses untuk tindakan ini.'));
