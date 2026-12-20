import { Inject, Injectable } from '@nestjs/common';
import { Model, QueryFilter } from 'mongoose';
import { PROJECT_MODEL, TASK_MODEL } from '../database/database.constants';
import { ProjectRecord } from '../projects/schemas/project.schema';
import { TaskRecord } from '../tasks/schemas/task.schema';

function jakartaStartOfToday(now: Date): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const day = Number(parts.find((part) => part.type === 'day')?.value);
  return new Date(Date.UTC(year, month - 1, day));
}

@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(PROJECT_MODEL) private readonly projectModel: Model<ProjectRecord>,
    @Inject(TASK_MODEL) private readonly taskModel: Model<TaskRecord>,
  ) {}

  async getSummary(): Promise<unknown> {
    const startOfToday = jakartaStartOfToday(new Date());
    const afterThreeDays = new Date(startOfToday);
    afterThreeDays.setUTCDate(afterThreeDays.getUTCDate() + 4);

    const overdueFilter: QueryFilter<TaskRecord> = {
      isDeleted: false,
      status: { $ne: 'done' },
      dueDate: { $lt: startOfToday, $ne: null },
    };
    const upcomingFilter: QueryFilter<TaskRecord> = {
      isDeleted: false,
      status: { $ne: 'done' },
      dueDate: { $gte: startOfToday, $lt: afterThreeDays },
    };

    const [activeProjects, archivedProjects, groupedStatuses, overdueCount, upcomingCount, overdueTasks, upcomingDeadlines] =
      await Promise.all([
        this.projectModel.countDocuments({ status: 'active' }).exec(),
        this.projectModel.countDocuments({ status: 'archived' }).exec(),
        this.taskModel
          .aggregate([
            { $match: { isDeleted: false } },
            { $group: { _id: '$status', count: { $sum: 1 } } },
          ])
          .exec(),
        this.taskModel.countDocuments(overdueFilter).exec(),
        this.taskModel.countDocuments(upcomingFilter).exec(),
        this.taskModel
          .find(overdueFilter)
          .sort({ dueDate: 1 })
          .limit(5)
          .populate('projectId', 'name color status')
          .lean()
          .exec(),
        this.taskModel
          .find(upcomingFilter)
          .sort({ dueDate: 1 })
          .limit(8)
          .populate('projectId', 'name color status')
          .lean()
          .exec(),
      ]);

    const tasksByStatus = { todo: 0, in_progress: 0, done: 0 };
    for (const item of groupedStatuses as Array<{ _id: keyof typeof tasksByStatus; count: number }>) {
      if (item._id in tasksByStatus) tasksByStatus[item._id] = item.count;
    }
    const totalTasks = tasksByStatus.todo + tasksByStatus.in_progress + tasksByStatus.done;

    return {
      activeProjects,
      archivedProjects,
      totalProjects: activeProjects + archivedProjects,
      totalTasks,
      tasksByStatus,
      completionRate: totalTasks === 0 ? 0 : Math.round((tasksByStatus.done / totalTasks) * 100),
      overdueCount,
      upcomingCount,
      overdueTasks,
      upcomingDeadlines,
    };
  }
}
