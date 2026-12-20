'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { AnalyticsSummary, Project, Task } from '@/types';
import { EmptyState, ErrorBanner, LoadingState, PriorityBadge, StatusBadge, formatDate } from '@/components/ui';

export default function DashboardPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [recentTasks, setRecentTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([api.getAnalytics(), api.getProjects('active'), api.getTasks({ page: 1, limit: 5, sortBy: 'createdAt', sortOrder: 'desc' })])
      .then(([nextSummary, nextProjects, taskPage]) => {
        if (!alive) return;
        setSummary(nextSummary);
        setProjects(nextProjects.slice(0, 4));
        setRecentTasks(taskPage.items);
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof ApiError ? err.message : 'Gagal memuat dashboard.');
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  if (loading) return <LoadingState />;

  return (
    <div className="dashboard-stack">
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <section className="welcome-panel">
        <div>
          <span className="eyebrow">YOUR DAY AT A GLANCE</span>
          <h2>Make room for meaningful progress.</h2>
          <p>Keep your projects moving and your next step clear.</p>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="art-ring ring-one" /><div className="art-ring ring-two" />
          <div className="art-check">✓</div><span className="art-star star-a">✳</span><span className="art-star star-b">✦</span>
        </div>
        <Link className="welcome-link" href="/tasks">View tasks <span>↗</span></Link>
      </section>

      <section className="metric-grid">
        <article className="metric-card">
          <div className="metric-head"><span className="metric-icon lavender">▦</span><span className="metric-label">Active projects</span></div>
          <strong className="metric-value">{summary?.activeProjects ?? 0}</strong>
          <span className="metric-foot">{summary?.archivedProjects ?? 0} archived</span>
        </article>
        <article className="metric-card">
          <div className="metric-head"><span className="metric-icon blue">☷</span><span className="metric-label">Total tasks</span></div>
          <strong className="metric-value">{summary?.totalTasks ?? 0}</strong>
          <span className="metric-foot">Across all projects</span>
        </article>
        <article className="metric-card">
          <div className="metric-head"><span className="metric-icon green">✓</span><span className="metric-label">Completed</span></div>
          <strong className="metric-value">{summary?.tasksByStatus.done ?? 0}</strong>
          <span className="metric-foot">{summary?.completionRate ?? 0}% completion rate</span>
        </article>
        <article className="metric-card">
          <div className="metric-head"><span className="metric-icon coral">◷</span><span className="metric-label">Overdue</span></div>
          <strong className="metric-value">{summary?.overdueCount ?? 0}</strong>
          <span className="metric-foot">Tasks past their due date</span>
        </article>
      </section>

      <section className="dashboard-columns">
        <div className="panel project-panel">
          <div className="panel-heading"><div><span className="eyebrow">KEEP THINGS MOVING</span><h3>Active projects</h3></div><Link href="/projects" className="text-link">All projects <span>→</span></Link></div>
          {projects.length === 0 ? (
            <EmptyState title="No active projects yet" description="Create a project to group related tasks and track progress." action={<Link className="button button-primary" href="/projects">Create project</Link>} />
          ) : (
            <div className="project-list">
              {projects.map((project) => (
                <Link href="/projects" className="project-row" key={project._id}>
                  <span className="project-color" style={{ background: project.color }} />
                  <span className="project-row-main"><strong>{project.name}</strong><small>{project.totalTasks ?? 0} tasks · {project.completedTasks ?? 0} completed</small></span>
                  <span className="project-progress-wrap"><span className="progress-track"><span style={{ width: `${project.completionRate ?? 0}%`, background: project.color }} /></span><small>{project.completionRate ?? 0}%</small></span>
                  <span className="row-arrow">↗</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="panel focus-panel">
          <div className="panel-heading"><div><span className="eyebrow">DON'T LET IT SLIP</span><h3>Coming up</h3></div><span className="heading-count">{summary?.upcomingCount ?? 0}</span></div>
          {(summary?.upcomingDeadlines.length ?? 0) === 0 ? (
            <div className="compact-empty"><span>✦</span><p>No deadlines due from today through the next three days.</p></div>
          ) : (
            <div className="deadline-list">
              {summary?.upcomingDeadlines.slice(0, 4).map((task) => (
                <div className="deadline-row" key={task._id}>
                  <span className="deadline-mark" />
                  <div className="deadline-main"><strong>{task.title}</strong><small>{typeof task.projectId === 'string' ? 'Project' : task.projectId.name}</small></div>
                  <span className="deadline-date">{formatDate(task.dueDate)}</span>
                </div>
              ))}
            </div>
          )}
          {(summary?.overdueCount ?? 0) > 0 && <div className="overdue-section"><div className="overdue-section-heading"><span className="eyebrow">PAST DUE</span><span>{summary?.overdueCount} total</span></div>{summary?.overdueTasks.map((task) => <div className="overdue-row" key={task._id}><span className="overdue-dot" /><div><strong>{task.title}</strong><small>{typeof task.projectId === 'string' ? 'Project' : task.projectId.name}</small></div><time>{formatDate(task.dueDate)}</time></div>)}</div>}
        </div>
      </section>

      <section className="panel status-summary-panel">
        <div className="panel-heading"><div><span className="eyebrow">WORKLOAD BREAKDOWN</span><h3>Tasks by status</h3></div><Link href="/tasks" className="text-link">Manage tasks <span>→</span></Link></div>
        <div className="status-summary-grid">
          <div><div className="status-summary-label"><span className="status-summary-dot todo-dot" />To do</div><strong>{summary?.tasksByStatus.todo ?? 0}</strong><span className="progress-track"><span style={{ width: `${summary?.totalTasks ? (summary.tasksByStatus.todo / summary.totalTasks) * 100 : 0}%`, background: '#a5a5b5' }} /></span></div>
          <div><div className="status-summary-label"><span className="status-summary-dot progress-dot" />In progress</div><strong>{summary?.tasksByStatus.in_progress ?? 0}</strong><span className="progress-track"><span style={{ width: `${summary?.totalTasks ? (summary.tasksByStatus.in_progress / summary.totalTasks) * 100 : 0}%`, background: '#6f9cdf' }} /></span></div>
          <div><div className="status-summary-label"><span className="status-summary-dot done-dot" />Done</div><strong>{summary?.tasksByStatus.done ?? 0}</strong><span className="progress-track"><span style={{ width: `${summary?.totalTasks ? (summary.tasksByStatus.done / summary.totalTasks) * 100 : 0}%`, background: '#55b792' }} /></span></div>
        </div>
      </section>

      <section className="panel recent-panel">
        <div className="panel-heading"><div><span className="eyebrow">LATEST ACTIVITY</span><h3>Recently added tasks</h3></div><Link href="/tasks" className="text-link">Open task manager <span>→</span></Link></div>
        {recentTasks.length === 0 ? (
          <EmptyState title="Your task list is clear" description="Add your first task and turn an idea into an actionable next step." action={<Link className="button button-primary" href="/tasks">Create task</Link>} />
        ) : (
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Task</th><th>Project</th><th>Priority</th><th>Status</th><th>Due date</th></tr></thead><tbody>
            {recentTasks.map((task) => <tr key={task._id}><td><strong className="table-task-title">{task.title}</strong></td><td>{typeof task.projectId === 'string' ? '—' : task.projectId.name}</td><td><PriorityBadge priority={task.priority} /></td><td><StatusBadge status={task.status} /></td><td className="muted-cell">{formatDate(task.dueDate)}</td></tr>)}
          </tbody></table></div>
        )}
      </section>
    </div>
  );
}
