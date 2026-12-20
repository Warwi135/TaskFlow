import { Module, Inject, Injectable, OnApplicationShutdown } from '@nestjs/common';
import mongoose, { Connection, Model } from 'mongoose';
import { MONGO_CONNECTION, PROJECT_MODEL, TASK_MODEL } from './database.constants';
import { ProjectRecord, ProjectSchema } from '../projects/schemas/project.schema';
import { TaskRecord, TaskSchema } from '../tasks/schemas/task.schema';

@Injectable()
class DatabaseLifecycleService implements OnApplicationShutdown {
  constructor(@Inject(MONGO_CONNECTION) private readonly connection: Connection) {}

  async onApplicationShutdown(): Promise<void> {
    await this.connection.close();
  }
}

@Module({
  providers: [
    {
      provide: MONGO_CONNECTION,
      useFactory: async (): Promise<Connection> => {
        const uri = process.env.MONGODB_URI;
        if (!uri) {
          throw new Error('MONGODB_URI is missing. Copy backend/.env.example to backend/.env.');
        }
        const connection = mongoose.createConnection(uri, {
          serverSelectionTimeoutMS: 10_000,
          maxPoolSize: 10,
          autoIndex: true,
        });
        await connection.asPromise();
        return connection;
      },
    },
    {
      provide: PROJECT_MODEL,
      useFactory: (connection: Connection): Model<ProjectRecord> =>
        (connection.models.Project as Model<ProjectRecord> | undefined) ??
        connection.model<ProjectRecord>('Project', ProjectSchema, 'projects'),
      inject: [MONGO_CONNECTION],
    },
    {
      provide: TASK_MODEL,
      useFactory: (connection: Connection): Model<TaskRecord> =>
        (connection.models.Task as Model<TaskRecord> | undefined) ??
        connection.model<TaskRecord>('Task', TaskSchema, 'tasks'),
      inject: [MONGO_CONNECTION],
    },
    DatabaseLifecycleService,
  ],
  exports: [MONGO_CONNECTION, PROJECT_MODEL, TASK_MODEL],
})
export class DatabaseModule {}
