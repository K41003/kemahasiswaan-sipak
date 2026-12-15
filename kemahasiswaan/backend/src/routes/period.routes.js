import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as ctrl from '../controllers/period.controller.js';

const router = Router();
const idParam = param('id').isInt({ min: 1 }).withMessage('ID tidak valid.');

router.use(authenticate);

// Periode
router.get('/periods', ctrl.listPeriods);
router.post(
  '/periods',
  authorize('WAKA3', 'KETUA_BPH'),
  [
    body('name').trim().notEmpty().withMessage('Nama periode wajib diisi.'),
    body('startDate').isISO8601().withMessage('Tanggal mulai tidak valid.'),
    body('endDate').isISO8601().withMessage('Tanggal selesai tidak valid.'),
  ],
  validate,
  ctrl.createPeriod
);
router.put('/periods/:id', authorize('WAKA3', 'KETUA_BPH'), [idParam], validate, ctrl.updatePeriod);
router.post('/periods/:id/handover', authorize('WAKA3', 'KETUA_BPH'), [idParam], validate, ctrl.handoverPeriod);

// Divisi
router.get('/divisions', ctrl.listDivisions);
router.post(
  '/divisions',
  authorize('WAKA3', 'KETUA_BPH', 'SEKRETARIS'),
  [
    body('periodId').isInt({ min: 1 }).withMessage('Periode wajib dipilih.'),
    body('name').trim().notEmpty().withMessage('Nama divisi wajib diisi.'),
  ],
  validate,
  ctrl.createDivision
);
router.delete('/divisions/:id', authorize('WAKA3', 'KETUA_BPH', 'SEKRETARIS'), [idParam], validate, ctrl.deleteDivision);

// Anggota
router.get('/members', ctrl.listMembers);
router.post(
  '/members',
  authorize('WAKA3', 'KETUA_BPH', 'SEKRETARIS'),
  [
    body('nim').trim().notEmpty().withMessage('NIM wajib diisi.'),
    body('name').trim().notEmpty().withMessage('Nama anggota wajib diisi.'),
  ],
  validate,
  ctrl.createMember
);
router.put('/members/:id', authorize('WAKA3', 'KETUA_BPH', 'SEKRETARIS'), [idParam], validate, ctrl.updateMember);
router.delete('/members/:id', authorize('WAKA3', 'KETUA_BPH', 'SEKRETARIS'), [idParam], validate, ctrl.deleteMember);

// Pengurus per periode
router.get('/assignments', ctrl.listAssignments);
router.post(
  '/assignments',
  authorize('WAKA3', 'KETUA_BPH', 'SEKRETARIS'),
  [
    body('periodId').isInt({ min: 1 }).withMessage('Periode wajib dipilih.'),
    body('memberId').isInt({ min: 1 }).withMessage('Anggota wajib dipilih.'),
    body('positionTitle').trim().notEmpty().withMessage('Jabatan wajib diisi.'),
  ],
  validate,
  ctrl.upsertAssignment
);
router.delete('/assignments/:id', authorize('WAKA3', 'KETUA_BPH', 'SEKRETARIS'), [idParam], validate, ctrl.deleteAssignment);

// Akun pengurus tambahan (Ketua, Sekretaris, Bendahara)
router.get('/org-accounts', authorize('WAKA3', 'KETUA_BPH'), ctrl.listOrgAccounts);
router.post(
  '/org-accounts',
  authorize('WAKA3', 'KETUA_BPH'),
  [
    body('name').trim().notEmpty().withMessage('Nama wajib diisi.'),
    body('email').isEmail().withMessage('Email tidak valid.'),
    body('password').isLength({ min: 6 }).withMessage('Password minimal 6 karakter.'),
    body('role').isIn(['KETUA_BPH', 'SEKRETARIS', 'BENDAHARA']).withMessage('Role tidak valid.'),
  ],
  validate,
  ctrl.createOrgAccount
);
router.patch('/org-accounts/:id/toggle', authorize('WAKA3', 'KETUA_BPH'), [idParam], validate, ctrl.toggleOrgAccountStatus);

export default router;
