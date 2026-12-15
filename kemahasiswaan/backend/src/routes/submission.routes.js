import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadDocument } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/submission.controller.js';

const router = Router();
router.use(authenticate);

const idParam = param('id').isInt({ min: 1 }).withMessage('ID tidak valid.');

const submissionFields = [
  body('categoryId').isInt({ min: 1 }).withMessage('Jenis surat wajib dipilih.'),
  body('letterNumber').optional({ values: 'falsy' }).trim().isLength({ max: 100 }).withMessage('Nomor surat maksimal 100 karakter.'),
  body('letterDate').isISO8601().withMessage('Tanggal surat tidak valid.'),
  body('subject').trim().notEmpty().withMessage('Perihal surat wajib diisi.').isLength({ max: 255 }).withMessage('Perihal maksimal 255 karakter.'),
  body('destination').trim().notEmpty().withMessage('Tujuan surat wajib diisi.').isLength({ max: 255 }).withMessage('Tujuan maksimal 255 karakter.'),
  body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }).withMessage('Keterangan maksimal 2000 karakter.'),
  body('activityId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Kegiatan tidak valid.'),
];

router.get(
  '/',
  [
    query('status').optional({ values: 'falsy' }).isIn(['MENUNGGU_PEMERIKSAAN', 'SEDANG_DIPERIKSA', 'MEMERLUKAN_REVISI', 'DISETUJUI', 'DITOLAK']).withMessage('Status tidak valid.'),
    query('categoryId').optional({ values: 'falsy' }).isInt().withMessage('Jenis surat tidak valid.'),
    query('organizationId').optional({ values: 'falsy' }).isInt().withMessage('Organisasi tidak valid.'),
    query('dateFrom').optional({ values: 'falsy' }).isISO8601().withMessage('Tanggal awal tidak valid.'),
    query('dateTo').optional({ values: 'falsy' }).isISO8601().withMessage('Tanggal akhir tidak valid.'),
  ],
  validate,
  c.list
);

router.post('/', authorize('KETUA_BPH'), uploadDocument, submissionFields, validate, c.create);
router.get('/:id', [idParam], validate, c.getOne);
router.post('/:id/revision', authorize('KETUA_BPH'), uploadDocument, [idParam], validate, c.uploadRevision);
router.post(
  '/:id/review',
  authorize('WAKA3'),
  [
    idParam,
    body('action').isIn(['MULAI_PERIKSA', 'SETUJU', 'REVISI', 'TOLAK']).withMessage('Tindakan tidak valid.'),
    body('note').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }).withMessage('Catatan maksimal 2000 karakter.'),
  ],
  validate,
  c.review
);
router.get(
  '/:id/documents/:docId/download',
  [idParam, param('docId').isInt({ min: 1 }).withMessage('ID dokumen tidak valid.')],
  validate,
  c.download
);

export default router;
