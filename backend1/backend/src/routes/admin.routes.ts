import { Router } from 'express';
import { getSystemStats } from '../controllers/admin.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';

const router = Router();

// Only authenticated admins can access system-wide statistics
router.get('/stats', authenticate as any, requireRole('ADMIN') as any, getSystemStats as any);

export default router;
