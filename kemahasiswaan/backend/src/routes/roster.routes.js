import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/roster.controller.js';

const router = Router();
router.use(authenticate);

// Ketua BPH mengelola data organisasinya; Waka III hanya dapat melihat (wajib menyertakan ?organizationId=)
const write = authorize('KETUA_BPH');
const idParam = param('id').isInt({ min: 1 }).withMessage('ID tidak valid.');

const periodeRule = (field, loc = body) =>
  loc(field)
    .trim()
    .matches(/^\d{4}\/\d{4}$/)
    .withMessage('Periode harus berformat 2026/2027.')
    .bail()
    .custom((v) => {
      const [a, b] = v.split('/').map(Number);
      return b === a + 1;
    })
    .withMessage('Periode harus berurutan, contoh 2026/2027.');

const POSITIONS = ['KETUA', 'WAKIL_KETUA', 'SEKRETARIS', 'BENDAHARA', 'KEPALA_DIVISI', 'STAF_DIVISI'];
const thisYear = new Date().getFullYear();

const memberFields = [
  body('name').trim().notEmpty().withMessage('Nama anggota wajib diisi.').isLength({ max: 150 }).withMessage('Nama maksimal 150 karakter.'),
  body('nim').trim().matches(/^[A-Za-z0-9.\-]{5,30}$/).withMessage('NIM 5-30 karakter (huruf, angka, titik, atau strip).'),
  body('email').optional({ values: 'falsy' }).trim().isEmail().withMessage('Format email tidak valid.').isLength({ max: 150 }),
  body('phone').optional({ values: 'falsy' }).trim().matches(/^[0-9+\-\s]{8,20}$/).withMessage('Nomor telepon tidak valid.'),
  body('major').optional({ values: 'falsy' }).trim().isLength({ max: 100 }).withMessage('Program studi maksimal 100 karakter.'),
  body('angkatan').optional({ values: 'falsy' }).isInt({ min: 2000, max: thisYear + 1 }).withMessage('Angkatan tidak valid.'),
  body('status').optional({ values: 'falsy' }).isIn(['AKTIF', 'NONAKTIF', 'ALUMNI']).withMessage('Status anggota tidak valid.'),
  body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 255 }).withMessage('Catatan maksimal 255 karakter.'),
];
const divisionFields = [
  body('name').trim().notEmpty().withMessage('Nama divisi wajib diisi.').isLength({ max: 100 }).withMessage('Nama divisi maksimal 100 karakter.'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 255 }).withMessage('Deskripsi maksimal 255 karakter.'),
];
const positionRule = body('position').isIn(POSITIONS).withMessage('Jabatan tidak valid.');
const divisionRef = body('divisionId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Divisi tidak valid.');

const orgQuery = query('organizationId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Organisasi tidak valid.');

// Anggota
router.get(
  '/members',
  [
    orgQuery,
    query('status').optional({ values: 'falsy' }).isIn(['AKTIF', 'NONAKTIF', 'ALUMNI']).withMessage('Status tidak valid.'),
    query('q').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
  ],
  validate,
  c.listMembers
);
router.post('/members', write, memberFields, validate, c.createMember);
router.put('/members/:id', write, [idParam, ...memberFields], validate, c.updateMember);
router.delete('/members/:id', write, [idParam], validate, c.removeMember);

// Divisi
router.get('/divisions', [orgQuery], validate, c.listDivisions);
router.post('/divisions', write, divisionFields, validate, c.createDivision);
router.put('/divisions/:id', write, [idParam, ...divisionFields], validate, c.updateDivision);
router.delete('/divisions/:id', write, [idParam], validate, c.removeDivision);

// Kepengurusan per periode
router.get('/board/periods', [orgQuery], validate, c.listPeriods);
router.get('/board', [orgQuery, query('periode').optional({ values: 'falsy' }).matches(/^\d{4}\/\d{4}$/).withMessage('Periode tidak valid.')], validate, c.listBoard);
router.post(
  '/board',
  write,
  [body('memberId').isInt({ min: 1 }).withMessage('Anggota wajib dipilih.'), periodeRule('periode'), positionRule, divisionRef],
  validate,
  c.createAssignment
);
router.post('/board/copy', write, [periodeRule('fromPeriode'), periodeRule('toPeriode')], validate, c.copyBoard);
router.put('/board/:id', write, [idParam, positionRule, divisionRef], validate, c.updateAssignment);
router.delete('/board/:id', write, [idParam], validate, c.removeAssignment);

export default router;
