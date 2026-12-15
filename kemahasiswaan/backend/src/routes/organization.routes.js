import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/organization.controller.js';

const router = Router();
router.use(authenticate, authorize('WAKA3'));

const idParam = param('id').isInt({ min: 1 }).withMessage('ID tidak valid.');
const orgFields = [
  body('name').trim().notEmpty().withMessage('Nama organisasi wajib diisi.').isLength({ max: 150 }).withMessage('Nama maksimal 150 karakter.'),
  body('shortName').optional({ values: 'falsy' }).trim().isLength({ max: 50 }).withMessage('Singkatan maksimal 50 karakter.'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }).withMessage('Deskripsi maksimal 1000 karakter.'),
  body('periode').trim().matches(/^\d{4}\/\d{4}$/).withMessage('Periode harus berformat 2026/2027.'),
];
const accountFields = [
  body('name').trim().notEmpty().withMessage('Nama Ketua BPH wajib diisi.').isLength({ max: 150 }),
  body('email').trim().toLowerCase().isEmail().withMessage('Format email tidak valid.'),
  body('password').isLength({ min: 8, max: 72 }).withMessage('Password minimal 8 karakter.'),
];

router.get('/', c.list);
router.post('/', orgFields, validate, c.create);
router.put('/:id', [idParam, ...orgFields], validate, c.update);
router.post('/:id/ketua', [idParam, ...accountFields], validate, c.createKetua);

export const accountRouter = Router();
accountRouter.use(authenticate, authorize('WAKA3'));
accountRouter.put(
  '/:id',
  [
    idParam,
    body('name').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
    body('email').optional({ values: 'falsy' }).trim().toLowerCase().isEmail().withMessage('Format email tidak valid.'),
    body('isActive').optional().isBoolean().toBoolean(),
    body('password').optional({ values: 'falsy' }).isLength({ min: 8, max: 72 }).withMessage('Password minimal 8 karakter.'),
  ],
  validate,
  c.updateAccount
);

export default router;
