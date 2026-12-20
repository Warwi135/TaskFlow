import { Schema, HydratedDocument } from 'mongoose';

export type ProjectStatus = 'active' | 'archived';

export interface ProjectRecord {
  name: string;
  description: string;
  color: string;
  status: ProjectStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type ProjectDocument = HydratedDocument<ProjectRecord>;

export const ProjectSchema = new Schema<ProjectRecord>(
  {
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 80 },
    description: { type: String, trim: true, default: '', maxlength: 500 },
    color: {
      type: String,
      default: '#3B82F6',
      match: /^#[0-9A-Fa-f]{6}$/,
    },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  },
  { timestamps: true, versionKey: false, collection: 'projects' },
);

ProjectSchema.index({ status: 1, createdAt: -1 });
