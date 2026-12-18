import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadDocument } from '../middleware/upload.js';
import * as c from '../controllers/activity.controller.js';

const router = Router();
router.use(authenticate);

// Ketua BPH mengelola kegiatan organisasinya; Waka III hanya membaca (daftar wajib menyertakan ?organizationId=)
const write = authorize('KETUA_BPH');
const idParam = param('id').isInt({ min: 1 }).withMessage('ID tidak valid.');
const optInt = (f, msg) => body(f).optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage(msg);
const optDate = (f, msg) => body(f).optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage(msg);

const periodeRule = body('periode')
  .optional({ values: 'falsy' })
  .trim()
  .matches(/^\d{4}\/\d{4}$/)
  .withMessage('Periode harus berformat 2026/2027.')
  .bail()
  .custom((v) => {
    const [a, b] = v.split('/').map(Number);
    return b === a + 1;
  })
  .withMessage('Periode harus berurutan, contoh 2026/2027.');

const activityFields = [
  body('title').trim().notEmpty().withMessage('Nama kegiatan wajib diisi.').isLength({ max: 200 }).withMessage('Nama kegiatan maksimal 200 karakter.'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }).withMessage('Deskripsi maksimal 2000 karakter.'),
  body('location').optional({ values: 'falsy' }).trim().isLength({ max: 200 }).withMessage('Lokasi maksimal 200 karakter.'),
  optInt('divisionId', 'Divisi tidak valid.'),
  optInt('picMemberId', 'Penanggung jawab tidak valid.'),
  optDate('startDate', 'Tanggal mulai tidak valid.'),
  optDate('endDate', 'Tanggal selesai tidak valid.'),
  body('status').optional({ values: 'falsy' }).isIn(['RENCANA', 'BERJALAN', 'SELESAI', 'BATAL']).withMessage('Status kegiatan tidak valid.'),
  periodeRule,
];

const taskFields = [
  body('title').trim().notEmpty().withMessage('Nama tugas wajib diisi.').isLength({ max: 200 }).withMessage('Nama tugas maksimal 200 karakter.'),
  optInt('assigneeId', 'Pelaksana tugas tidak valid.'),
  optDate('dueDate', 'Tenggat tidak valid.'),
  body('status').optional({ values: 'falsy' }).isIn(['BELUM', 'PROSES', 'SELESAI']).withMessage('Status tugas tidak valid.'),
];

router.get(
  '/',
  [
    query('organizationId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Organisasi tidak valid.'),
    query('periode').optional({ values: 'falsy' }).matches(/^(\d{4}\/\d{4}|SEMUA)$/).withMessage('Periode tidak valid.'),
    query('status').optional({ values: 'falsy' }).isIn(['RENCANA', 'BERJALAN', 'SELESAI', 'BATAL']).withMessage('Status tidak valid.'),
    query('q').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
  ],
  validate,
  c.list
);
router.post('/', write, activityFields, validate, c.create);
router.get('/:id', [idParam], validate, c.getOne);
router.put('/:id', write, [idParam, ...activityFields], validate, c.update);
router.delete('/:id', write, [idParam], validate, c.remove);

const taskId = param('taskId').isInt({ min: 1 }).withMessage('ID tugas tidak valid.');
router.post('/:id/tasks', write, [idParam, ...taskFields], validate, c.createTask);
router.put('/:id/tasks/:taskId', write, [idParam, taskId, ...taskFields], validate, c.updateTask);
router.delete('/:id/tasks/:taskId', write, [idParam, taskId], validate, c.removeTask);

router.post(
  '/:id/committee',
  write,
  [idParam, body('memberId').isInt({ min: 1 }).withMessage('Anggota wajib dipilih.'), body('role').trim().notEmpty().withMessage('Peran panitia wajib diisi.').isLength({ max: 100 }).withMessage('Peran maksimal 100 karakter.')],
  validate,
  c.addCommittee
);
router.delete('/:id/committee/:cid', write, [idParam, param('cid').isInt({ min: 1 }).withMessage('ID panitia tidak valid.')], validate, c.removeCommittee);

router.post('/:id/lpj', write, uploadDocument, [idParam], validate, c.uploadLpj);
router.post('/:id/documentation', write, uploadDocument, [idParam], validate, c.uploadDocumentation);
router.patch('/:id/cancel-reason', write, [idParam], validate, c.saveCancelReason);
router.get('/:id/download/:type', [idParam, param('type').isIn(['lpj', 'documentation'])], validate, c.downloadRealization);

export default router;
