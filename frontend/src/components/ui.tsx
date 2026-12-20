import type { ReactNode } from 'react';
import type { TaskPriority, TaskStatus } from '@/types';

export function StatusBadge({ status }: { status: TaskStatus | 'active' | 'archived' }) {
  const labels: Record<string, string> = {
    todo: 'To do', in_progress: 'In progress', done: 'Done', active: 'Active', archived: 'Archived',
  };
  return <span className={`status-badge status-${status}`}>{labels[status] ?? status}</span>;
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const labels: Record<TaskPriority, string> = { low: 'Low', medium: 'Medium', high: 'High' };
  return <span className={`priority-badge priority-${priority}`}><i />{labels[priority]}</span>;
}

export function LoadingState({ label = 'Loading your workspace...' }: { label?: string }) {
  return <div className="loading-state"><span className="spinner" />{label}</div>;
}

export function ErrorBanner({ children }: { children: ReactNode }) {
  return <div className="error-banner" role="alert"><span>!</span><div>{children}</div></div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">✳</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return 'No due date';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  }).format(parsed);
}

export function projectName(projectId: string | { name: string }): string {
  return typeof projectId === 'string' ? 'Project' : projectId.name;
}
