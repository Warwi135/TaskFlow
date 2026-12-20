import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Connection, Model, Types } from 'mongoose';
import { MONGO_CONNECTION, PROJECT_MODEL, TASK_MODEL } from '../database/database.constants';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ListProjectsQueryDto } from './dto/list-projects-query.dto';
import { ProjectRecord } from './schemas/project.schema';
import { TaskRecord } from '../tasks/schemas/task.schema';

@Injectable()
export class ProjectsService {
  constructor(
    @Inject(PROJECT_MODEL) private readonly projectModel: Model<ProjectRecord>,
    @Inject(TASK_MODEL) private readonly taskModel: Model<TaskRecord>,
    @Inject(MONGO_CONNECTION) private readonly connection: Connection,
  ) {}

  async create(dto: CreateProjectDto): Promise<unknown> {
    const created = await this.projectModel.create({
      name: dto.name,
      description: dto.description ?? '',
      color: dto.color ?? '#3B82F6',
      status: 'active',
    });
    return created.toObject();
  }

  async findAll(query: ListProjectsQueryDto): Promise<unknown[]> {
    const match = query.status ? { status: query.status } : {};
    const projects = await this.projectModel
      .aggregate([
        { $match: match },
        {
          $lookup: {
            from: this.taskModel.collection.name,
            let: { currentProjectId: '$_id' },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ['$projectId', '$$currentProjectId'] },
                      { $eq: ['$isDeleted', false] },
                    ],
                  },
                },
              },
              {
                $group: {
                  _id: null,
                  total: { $sum: 1 },
                  completed: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
                },
              },
            ],
            as: 'taskStats',
          },
        },
        {
          $addFields: {
            totalTasks: { $ifNull: [{ $arrayElemAt: ['$taskStats.total', 0] }, 0] },
            completedTasks: { $ifNull: [{ $arrayElemAt: ['$taskStats.completed', 0] }, 0] },
          },
        },
        {
          $addFields: {
            completionRate: {
              $cond: [
                { $gt: ['$totalTasks', 0] },
                { $round: [{ $multiply: [{ $divide: ['$completedTasks', '$totalTasks'] }, 100] }, 0] },
                0,
              ],
            },
          },
        },
        { $project: { taskStats: 0 } },
        { $sort: { updatedAt: -1, _id: 1 } },
      ])
      .exec();
    return projects;
  }

  async findOne(id: string): Promise<unknown> {
    const project = await this.projectModel.findById(id).lean().exec();
    if (!project) throw new NotFoundException('Project tidak ditemukan.');

    const stats = await this.taskModel.aggregate([
      { $match: { projectId: new Types.ObjectId(id), isDeleted: false } },
      {
        $group: {
          _id: null,
          totalTasks: { $sum: 1 },
          completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
        },
      },
    ]);
    const totalTasks = stats[0]?.totalTasks ?? 0;
    const completedTasks = stats[0]?.completedTasks ?? 0;
    return {
      ...project,
      totalTasks,
      completedTasks,
      completionRate: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
    };
  }

  async update(id: string, dto: UpdateProjectDto): Promise<unknown> {
    const updated = await this.projectModel
      .findByIdAndUpdate(id, { $set: dto }, { new: true, runValidators: true })
      .lean()
      .exec();
    if (!updated) throw new NotFoundException('Project tidak ditemukan.');
    return updated;
  }

  async remove(id: string): Promise<{ message: string; deletedTasks: number }> {
    const session = await this.connection.startSession();
    let deletedTasks = 0;
    try {
      await session.withTransaction(async () => {
        const project = await this.projectModel.findById(id).session(session).exec();
        if (!project) throw new NotFoundException('Project tidak ditemukan.');

        const deletion = await this.taskModel.deleteMany({ projectId: project._id }, { session });
        deletedTasks = deletion.deletedCount;
        await this.projectModel.deleteOne({ _id: project._id }, { session });
      });
    } catch (error) {
      const mongoError = error as { code?: number; message?: string };
      if (mongoError?.code === 20 || mongoError?.message?.includes('Transaction numbers are only allowed')) {
        throw new ServiceUnavailableException(
          'MongoDB harus berjalan sebagai replica set agar penghapusan project beserta task berjalan atomik.',
        );
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return { message: 'Project dan seluruh task terkait berhasil dihapus.', deletedTasks };
  }
}
