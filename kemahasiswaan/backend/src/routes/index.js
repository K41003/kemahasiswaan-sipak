import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { dashboard } from '../controllers/dashboard.controller.js';
import * as category from '../controllers/category.controller.js';
import * as notification from '../controllers/notification.controller.js';
import * as report from '../controllers/report.controller.js';
import authRoutes from './auth.routes.js';
import submissionRoutes from './submission.routes.js';
import organizationRoutes, { accountRouter } from './organization.routes.js';
import rosterRoutes from './roster.routes.js';
import activityRoutes from './activity.routes.js';
import templateRoutes from './template.routes.js';
import kepengurusanRoutes from './kepengurusan.routes.js';

const router = Router();

router.get('/health', (req, res) => res.json({ status: 'ok' }));
router.use('/auth', authRoutes);
router.get('/dashboard', authenticate, dashboard);
router.use('/submissions', submissionRoutes);
router.use('/organizations', organizationRoutes);
router.use('/accounts', accountRouter);
router.use('/roster', rosterRoutes);
router.use('/activities', activityRoutes);
router.use('/kepengurusan', kepengurusanRoutes);
router.use('/templates', templateRoutes);

// Jenis surat
const catFields = [
  body('name').trim().notEmpty().withMessage('Nama jenis surat wajib diisi.').isLength({ max: 100 }).withMessage('Nama maksimal 100 karakter.'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 255 }).withMessage('Deskripsi maksimal 255 karakter.'),
];
const catId = param('id').isInt({ min: 1 }).withMessage('ID tidak valid.');
router.get('/categories', authenticate, category.list);
router.post('/categories', authenticate, authorize('WAKA3'), catFields, validate, category.create);
router.put('/categories/:id', authenticate, authorize('WAKA3'), [catId, ...catFields], validate, category.update);
router.delete('/categories/:id', authenticate, authorize('WAKA3'), [catId], validate, category.remove);

// Notifikasi
router.get('/notifications', authenticate, notification.list);
router.put('/notifications/read-all', authenticate, notification.markAllRead);
router.put('/notifications/:id/read', authenticate, [catId], validate, notification.markRead);

// Laporan (Waka III)
router.get(
  '/reports/summary',
  authenticate,
  authorize('WAKA3'),
  [
    query('dateFrom').optional({ values: 'falsy' }).isISO8601().withMessage('Tanggal awal tidak valid.'),
    query('dateTo').optional({ values: 'falsy' }).isISO8601().withMessage('Tanggal akhir tidak valid.'),
  ],
  validate,
  report.summary
);
router.get('/activity-logs', authenticate, authorize('WAKA3'), report.activityLogs);

export default router;
