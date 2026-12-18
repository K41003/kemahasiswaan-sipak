import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadDocument } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/kepengurusan.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', c.list);
router.post(
  '/',
  authorize('KETUA_BPH'),
  uploadDocument,
  [body('periode').trim().notEmpty().withMessage('Periode baru wajib diisi.')],
  validate,
  c.create
);
router.patch(
  '/:id/status',
  authorize('WAKA3'),
  [
    param('id').isInt({ min: 1 }).withMessage('ID tidak valid.'),
    body('status').isIn(['DISETUJUI', 'DITOLAK']).withMessage('Status tidak valid.'),
  ],
  validate,
  c.updateStatus
);
router.get(
  '/:id/berita-acara',
  [param('id').isInt({ min: 1 }).withMessage('ID tidak valid.')],
  validate,
  c.downloadBeritaAcara
);
router.get(
  '/:id/sk',
  [param('id').isInt({ min: 1 }).withMessage('ID tidak valid.')],
  validate,
  c.downloadSK
);

export default router;
