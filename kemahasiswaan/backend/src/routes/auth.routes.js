import { Router } from 'express';
import { body } from 'express-validator';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/auth.controller.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.' },
});

const emailRule = body('email').trim().toLowerCase().isEmail().withMessage('Format email tidak valid.');

router.post(
  '/login',
  loginLimiter,
  [emailRule, body('password').isString().notEmpty().withMessage('Password wajib diisi.')],
  validate,
  c.login
);
router.get('/me', authenticate, c.me);
router.put(
  '/profile',
  authenticate,
  [body('name').trim().notEmpty().isLength({ max: 150 }).withMessage('Nama wajib diisi (maks. 150 karakter).'), emailRule],
  validate,
  c.updateProfile
);
router.put(
  '/password',
  authenticate,
  [
    body('currentPassword').notEmpty().withMessage('Password saat ini wajib diisi.'),
    body('newPassword').isLength({ min: 8, max: 72 }).withMessage('Password baru minimal 8 karakter.'),
  ],
  validate,
  c.changePassword
);

export default router;
