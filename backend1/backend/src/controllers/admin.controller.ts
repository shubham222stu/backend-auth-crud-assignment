import { Response, NextFunction } from 'express';
import { prisma } from '../config/db';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';

export const getSystemStats = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const totalUsers = await prisma.user.count();
    const totalTasks = await prisma.task.count();

    const taskStatusCounts = await prisma.task.groupBy({
      by: ['status'],
      _count: {
        _all: true,
      },
    });

    const taskPriorityCounts = await prisma.task.groupBy({
      by: ['priority'],
      _count: {
        _all: true,
      },
    });

    // Format stats for dashboard widget usage
    const statusCounts = {
      TODO: 0,
      IN_PROGRESS: 0,
      DONE: 0,
    } as Record<string, number>;

    taskStatusCounts.forEach((curr) => {
      statusCounts[curr.status] = curr._count._all;
    });

    const priorityCounts = {
      LOW: 0,
      MEDIUM: 0,
      HIGH: 0,
    } as Record<string, number>;

    taskPriorityCounts.forEach((curr) => {
      priorityCounts[curr.priority] = curr._count._all;
    });

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalTasks,
        statusCounts,
        priorityCounts,
      },
    });
  } catch (error) {
    next(error);
  }
};
