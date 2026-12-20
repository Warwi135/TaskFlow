import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Model, QueryFilter, Types } from 'mongoose';
import { PROJECT_MODEL, TASK_MODEL } from '../database/database.constants';
import { ProjectRecord } from '../projects/schemas/project.schema';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { ListTasksQueryDto } from './dto/list-tasks-query.dto';
import { TaskRecord } from './schemas/task.schema';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class TasksService {
  constructor(
    @Inject(TASK_MODEL) private readonly taskModel: Model<TaskRecord>,
    @Inject(PROJECT_MODEL) private readonly projectModel: Model<ProjectRecord>,
  ) {}

  private async assertProjectCanReceiveTasks(projectId: string): Promise<void> {
    if (!/^[a-fA-F0-9]{24}$/.test(projectId)) {
      throw new BadRequestException('projectId tidak valid.');
    }
    const project = await this.projectModel.findById(projectId).select('_id status').lean().exec();
    if (!project) throw new NotFoundException('Project tujuan tidak ditemukan.');
    if (project.status === 'archived') {
      throw new ConflictException('Task tidak dapat dibuat atau dipindahkan ke project yang diarsipkan.');
    }
  }

  async create(dto: CreateTaskDto): Promise<unknown> {
    await this.assertProjectCanReceiveTasks(dto.projectId);
    const created = await this.taskModel.create({
      ...dto,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      tags: dto.tags ?? [],
      status: dto.status ?? 'todo',
      priority: dto.priority ?? 'medium',
      isDeleted: false,
    });
    return this.taskModel.populate(created, { path: 'projectId', select: 'name color status' });
  }

  async findAll(query: ListTasksQueryDto): Promise<{
    items: unknown[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const filter: QueryFilter<TaskRecord> = {
      isDeleted: query.includeDeleted === true,
    };

    if (query.projectId) filter.projectId = new Types.ObjectId(query.projectId);
    if (query.status) filter.status = query.status;
    if (query.priority) filter.priority = query.priority;
    if (query.search?.trim()) {
      const escaped = escapeRegex(query.search.trim());
      const matcher = new RegExp(escaped, 'i');
      filter.$or = [{ title: matcher }, { description: matcher }];
    }

    const direction: 1 | -1 = query.sortOrder === 'desc' ? -1 : 1;
    const sortStage: Record<string, 1 | -1> =
      query.sortBy === 'priority'
        ? { __priorityRank: direction, _id: 1 }
        : query.sortBy === 'createdAt'
          ? { createdAt: direction, _id: 1 }
          : { __dueDateMissing: 1, dueDate: direction, _id: 1 };

    const [total, rawItems] = await Promise.all([
      this.taskModel.countDocuments(filter).exec(),
      this.taskModel
        .aggregate([
          { $match: filter },
          {
            $addFields: {
              __priorityRank: {
                $switch: {
                  branches: [
                    { case: { $eq: ['$priority', 'high'] }, then: 1 },
                    { case: { $eq: ['$priority', 'medium'] }, then: 2 },
                  ],
                  default: 3,
                },
              },
              __dueDateMissing: {
                $cond: [{ $eq: [{ $ifNull: ['$dueDate', null] }, null] }, 1, 0],
              },
            },
          },
          { $sort: sortStage },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $unset: ['__priorityRank', '__dueDateMissing'] },
        ])
        .exec(),
    ]);

    const items = await this.taskModel.populate(rawItems, {
      path: 'projectId',
      select: 'name color status',
    });
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string): Promise<unknown> {
    const task = await this.taskModel
      .findById(id)
      .populate('projectId', 'name color status')
      .lean()
      .exec();
    if (!task) throw new NotFoundException('Task tidak ditemukan.');
    return task;
  }

  async update(id: string, dto: UpdateTaskDto): Promise<unknown> {
    const existing = await this.taskModel.findOne({ _id: id, isDeleted: false }).select('projectId').lean().exec();
    if (!existing) throw new NotFoundException('Task aktif tidak ditemukan.');
    if (dto.projectId && dto.projectId !== String(existing.projectId)) {
      await this.assertProjectCanReceiveTasks(dto.projectId);
    }
    const update: Partial<TaskRecord> = {};
    if (dto.projectId !== undefined) update.projectId = new Types.ObjectId(dto.projectId);
    if (dto.title !== undefined) update.title = dto.title;
    if (dto.description !== undefined) update.description = dto.description;
    if (dto.status !== undefined) update.status = dto.status;
    if (dto.priority !== undefined) update.priority = dto.priority;
    if (dto.tags !== undefined) update.tags = dto.tags;
    if (dto.dueDate !== undefined) update.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;

    const updated = await this.taskModel
      .findOneAndUpdate({ _id: id, isDeleted: false }, { $set: update }, { new: true, runValidators: true })
      .populate('projectId', 'name color status')
      .lean()
      .exec();
    if (!updated) throw new NotFoundException('Task aktif tidak ditemukan.');
    return updated;
  }

  async softDelete(id: string): Promise<{ message: string }> {
    const task = await this.taskModel
      .findOneAndUpdate({ _id: id, isDeleted: false }, { $set: { isDeleted: true } }, { new: true })
      .lean()
      .exec();
    if (!task) throw new NotFoundException('Task aktif tidak ditemukan.');
    return { message: 'Task dipindahkan ke daftar terhapus.' };
  }

  async restore(id: string): Promise<{ message: string }> {
    const task = await this.taskModel
      .findOneAndUpdate({ _id: id, isDeleted: true }, { $set: { isDeleted: false } }, { new: true })
      .lean()
      .exec();
    if (!task) throw new NotFoundException('Task terhapus tidak ditemukan.');
    return { message: 'Task berhasil dipulihkan.' };
  }

  async permanentDelete(id: string): Promise<{ message: string }> {
    const deleted = await this.taskModel.findOneAndDelete({ _id: id, isDeleted: true }).lean().exec();
    if (!deleted) {
      const active = await this.taskModel.exists({ _id: id, isDeleted: false });
      if (active) throw new ConflictException('Soft-delete task terlebih dahulu sebelum menghapus permanen.');
      throw new NotFoundException('Task terhapus tidak ditemukan.');
    }
    return { message: 'Task dihapus permanen.' };
  }
}
