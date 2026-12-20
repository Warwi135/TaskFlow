export type ProjectStatus = 'active' | 'archived';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface Project {
  _id: string;
  name: string;
  description: string;
  color: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  totalTasks?: number;
  completedTasks?: number;
  completionRate?: number;
}

export interface TaskProjectRef {
  _id: string;
  name: string;
  color: string;
  status: ProjectStatus;
}

export interface Task {
  _id: string;
  projectId: string | TaskProjectRef;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string[];
  dueDate: string | null;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AnalyticsSummary {
  activeProjects: number;
  archivedProjects: number;
  totalProjects: number;
  totalTasks: number;
  tasksByStatus: Record<TaskStatus, number>;
  completionRate: number;
  overdueCount: number;
  upcomingCount: number;
  overdueTasks: Task[];
  upcomingDeadlines: Task[];
}
