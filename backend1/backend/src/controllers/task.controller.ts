import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { NotFoundError, ForbiddenError } from '../utils/errors';
export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  DONE = 'DONE'
}

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH'
}

export const createTaskSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1, 'Title is required'),
    description: z.string().trim().optional(),
    status: z.nativeEnum(TaskStatus).optional(),
    priority: z.nativeEnum(TaskPriority).optional(),
  }),
});

export const updateTaskSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1, 'Title cannot be empty').optional(),
    description: z.string().trim().optional(),
    status: z.nativeEnum(TaskStatus).optional(),
    priority: z.nativeEnum(TaskPriority).optional(),
  }),
  params: z.object({
    id: z.string().min(1, 'Task ID parameter is required'),
  }),
});

export const taskIdSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Task ID parameter is required'),
  }),
});

export const getTasks = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    
    let tasks;
    if (user.role === 'ADMIN') {
      // Admins see all tasks, with user information included
      tasks = await prisma.task.findMany({
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    } else {
      // Regular users only see their own tasks
      tasks = await prisma.task.findMany({
        where: { userId: user.userId },
        orderBy: { createdAt: 'desc' },
      });
    }

    res.status(200).json({
      success: true,
      data: tasks,
    });
  } catch (error) {
    next(error);
  }
};

export const getTaskById = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const user = req.user!;

    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    });

    if (!task) {
      return next(new NotFoundError('Task not found'));
    }

    // Role check: Only task owner or Admin can retrieve
    if (task.userId !== user.userId && user.role !== 'ADMIN') {
      return next(new ForbiddenError('You do not have permission to view this task'));
    }

    res.status(200).json({
      success: true,
      data: task,
    });
  } catch (error) {
    next(error);
  }
};

export const createTask = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { title, description, status, priority } = req.body;
    const user = req.user!;

    const task = await prisma.task.create({
      data: {
        title,
        description,
        status: status || TaskStatus.TODO,
        priority: priority || TaskPriority.MEDIUM,
        userId: user.userId,
      },
    });

    res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: task,
    });
  } catch (error) {
    next(error);
  }
};

export const updateTask = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { title, description, status, priority } = req.body;
    const user = req.user!;

    const task = await prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      return next(new NotFoundError('Task not found'));
    }

    // Role check: Only owner or admin can update
    if (task.userId !== user.userId && user.role !== 'ADMIN') {
      return next(new ForbiddenError('You do not have permission to update this task'));
    }

    const updatedTask = await prisma.task.update({
      where: { id },
      data: {
        title: title !== undefined ? title : task.title,
        description: description !== undefined ? description : task.description,
        status: status !== undefined ? status : task.status,
        priority: priority !== undefined ? priority : task.priority,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Task updated successfully',
      data: updatedTask,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteTask = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const user = req.user!;

    const task = await prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      return next(new NotFoundError('Task not found'));
    }

    // Role check: Only owner or admin can delete
    if (task.userId !== user.userId && user.role !== 'ADMIN') {
      return next(new ForbiddenError('You do not have permission to delete this task'));
    }

    await prisma.task.delete({
      where: { id },
    });

    res.status(200).json({
      success: true,
      message: 'Task deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
