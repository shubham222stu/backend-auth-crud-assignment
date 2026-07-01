import { Router } from 'express';
import {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  createTaskSchema,
  updateTaskSchema,
  taskIdSchema,
} from '../controllers/task.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validation.middleware';

const router = Router();

// Apply authentication middleware to all task routes
router.use(authenticate as any);

router.get('/', getTasks as any);
router.post('/', validateRequest(createTaskSchema), createTask as any);

router.get('/:id', validateRequest(taskIdSchema), getTaskById as any);
router.put('/:id', validateRequest(updateTaskSchema), updateTask as any);
router.delete('/:id', validateRequest(taskIdSchema), deleteTask as any);

export default router;
