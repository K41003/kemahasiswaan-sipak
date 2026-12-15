import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/template.controller.js';

const router = Router();
router.use(authenticate);

const idParam = param('id').isInt({ min: 1 }).withMessage('ID tidak valid.');

router.get('/', c.list);
router.get('/:id/download', [idParam], validate, c.download);
router.post('/', authorize('WAKA3'), c.create);
router.delete('/:id', authorize('WAKA3'), [idParam], validate, c.remove);

export default router;