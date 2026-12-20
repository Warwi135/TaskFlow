'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { Project, Task, TaskPriority, TaskStatus } from '@/types';
import { EmptyState, ErrorBanner, LoadingState, PriorityBadge, StatusBadge, formatDate } from '@/components/ui';

const blankForm = { projectId: '', title: '', description: '', status: 'todo' as TaskStatus, priority: 'medium' as TaskPriority, tagsText: '', dueDate: '' };

export default function TasksPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [projectId, setProjectId] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('dueDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [showDeleted, setShowDeleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [form, setForm] = useState(blankForm);
  const requestSequence = useRef(0);

  const loadProjects = useCallback(async () => {
    try { setProjects(await api.getProjects()); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Gagal memuat project.'); }
  }, []);

  const loadTasks = useCallback(async () => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError('');
    try {
      const result = await api.getTasks({
        page, limit: 10, status: status === 'all' ? undefined : status,
        priority: priority === 'all' ? undefined : priority,
        projectId: projectId === 'all' ? undefined : projectId,
        search: search.trim() || undefined, sortBy, sortOrder, includeDeleted: showDeleted,
      });
      if (requestId !== requestSequence.current) return;
      const nextTotalPages = Math.max(1, result.totalPages);
      if (page > nextTotalPages) {
        setPage(nextTotalPages);
        return;
      }
      setTasks(result.items);
      setTotal(result.total);
      setTotalPages(nextTotalPages);
    } catch (err) {
      if (requestId === requestSequence.current) {
        setError(err instanceof ApiError ? err.message : 'Gagal mengambil daftar task.');
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [page, status, priority, projectId, search, sortBy, sortOrder, showDeleted]);

  useEffect(() => { void loadProjects(); }, [loadProjects]);
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadTasks(); }, search ? 250 : 0);
    return () => { window.clearTimeout(timer); requestSequence.current += 1; };
  }, [loadTasks, search]);

  function openCreate() {
    setEditing(null);
    setForm({ ...blankForm, projectId: projects.find((project) => project.status === 'active')?._id ?? '' });
    setModalOpen(true);
  }

  function openEdit(task: Task) {
    setEditing(task);
    setForm({
      projectId: typeof task.projectId === 'string' ? task.projectId : task.projectId._id,
      title: task.title, description: task.description ?? '', status: task.status, priority: task.priority,
      tagsText: (task.tags ?? []).join(', '), dueDate: task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : '',
    });
    setModalOpen(true);
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.projectId) { setError('Buat atau aktifkan project terlebih dahulu sebelum menambahkan task.'); return; }
    setSaving(true);
    setError('');
    const payload = {
      projectId: form.projectId, title: form.title, description: form.description,
      status: form.status, priority: form.priority,
      tags: form.tagsText.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean),
      dueDate: form.dueDate || null,
    };
    try {
      if (editing) await api.updateTask(editing._id, payload);
      else await api.createTask(payload);
      setModalOpen(false);
      setNotice(editing ? 'Task berhasil diperbarui.' : 'Task berhasil dibuat.');
      if (page !== 1) setPage(1);
      else await loadTasks();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan task.');
    } finally { setSaving(false); }
  }

  async function changeStatus(task: Task, nextStatus: TaskStatus) {
    try {
      await api.updateTask(task._id, { status: nextStatus });
      setNotice('Status task diperbarui.');
      await loadTasks();
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Gagal memperbarui status.'); }
  }

  async function softDelete(task: Task) {
    if (!window.confirm(`Pindahkan task “${task.title}” ke daftar terhapus?`)) return;
    try { await api.softDeleteTask(task._id); setNotice('Task dipindahkan ke daftar terhapus.'); await loadTasks(); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Gagal menghapus task.'); }
  }

  async function restore(task: Task) {
    try { await api.restoreTask(task._id); setNotice('Task berhasil dipulihkan.'); await loadTasks(); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Gagal memulihkan task.'); }
  }

  async function permanentlyDelete(task: Task) {
    if (!window.confirm(`Hapus permanen task “${task.title}”? Data tidak dapat dipulihkan.`)) return;
    try { await api.permanentDeleteTask(task._id); setNotice('Task dihapus permanen.'); await loadTasks(); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Gagal menghapus task permanen.'); }
  }

  return (
    <div className="page-stack">
      <div className="page-toolbar task-toolbar">
        <div className="filter-tabs"><button className={`filter-tab${!showDeleted ? ' selected' : ''}`} onClick={() => { setShowDeleted(false); setPage(1); }} type="button">Active tasks</button><button className={`filter-tab${showDeleted ? ' selected' : ''}`} onClick={() => { setShowDeleted(true); setPage(1); }} type="button">Trash</button></div>
        {!showDeleted && <button className="button button-primary" onClick={openCreate} type="button"><span>＋</span> New task</button>}
      </div>
      {notice && <div className="success-banner"><span>✓</span>{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
      {error && <ErrorBanner>{error}</ErrorBanner>}

      <section className="panel task-filter-panel">
        <div className="filter-grid">
          <label className="search-field"><span>⌕</span><input maxLength={100} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search tasks..." aria-label="Search tasks" /></label>
          <select value={projectId} onChange={(e) => { setProjectId(e.target.value); setPage(1); }} aria-label="Filter by project"><option value="all">All projects</option>{projects.map((project) => <option value={project._id} key={project._id}>{project.name}</option>)}</select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status"><option value="all">All statuses</option><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option></select>
          <select value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }} aria-label="Filter by priority"><option value="all">All priorities</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>
          <select value={`${sortBy}:${sortOrder}`} onChange={(e) => { const [nextSort, nextOrder] = e.target.value.split(':'); setSortBy(nextSort); setSortOrder(nextOrder as 'asc' | 'desc'); setPage(1); }} aria-label="Sort tasks"><option value="dueDate:asc">Due date ↑</option><option value="dueDate:desc">Due date ↓</option><option value="priority:asc">Priority: high first</option><option value="priority:desc">Priority: low first</option><option value="createdAt:desc">Newest first</option><option value="createdAt:asc">Oldest first</option></select>
        </div>
        <div className="filter-meta"><span>{total} {showDeleted ? 'deleted' : 'active'} task(s)</span><button type="button" className="text-link" onClick={() => { setSearch(''); setProjectId('all'); setStatus('all'); setPriority('all'); setSortBy('dueDate'); setSortOrder('asc'); setPage(1); }}>Reset filters</button></div>
      </section>

      <section className="panel task-list-panel">
        {loading ? <LoadingState label="Loading tasks..." /> : tasks.length === 0 ? (
          <EmptyState title={showDeleted ? 'Trash is empty' : 'No tasks match your filters'} description={showDeleted ? 'Deleted tasks will appear here, where you can restore or permanently remove them.' : 'Try changing your filters or add a new task to get started.'} action={!showDeleted ? <button className="button button-primary" onClick={openCreate} type="button">Create task</button> : undefined} />
        ) : (
          <div className="table-wrap"><table className="data-table task-table"><thead><tr><th>Task</th><th>Project</th><th>Priority</th><th>Status</th><th>Due date</th><th className="actions-column">Actions</th></tr></thead><tbody>
            {tasks.map((task) => <tr key={task._id}>
              <td><div className="task-title-cell"><strong className="table-task-title">{task.title}</strong>{task.tags.length > 0 && <div className="tag-row">{task.tags.slice(0, 3).map((tag) => <span className="tag-chip" key={tag}>{tag}</span>)}</div>}</div></td>
              <td>{typeof task.projectId === 'string' ? '—' : <span className="project-cell"><i style={{ background: task.projectId.color }} />{task.projectId.name}</span>}</td>
              <td><PriorityBadge priority={task.priority} /></td>
              <td>{showDeleted ? <span className="deleted-label">Deleted</span> : <select className="status-select" aria-label={`Change status for ${task.title}`} value={task.status} onChange={(e) => void changeStatus(task, e.target.value as TaskStatus)}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option></select>}</td>
              <td className="muted-cell">{formatDate(task.dueDate)}</td>
              <td><div className="table-actions">{showDeleted ? <><button type="button" className="action-link" onClick={() => void restore(task)}>Restore</button><button type="button" className="action-link danger" onClick={() => void permanentlyDelete(task)}>Delete forever</button></> : <><button type="button" className="action-link" onClick={() => openEdit(task)}>Edit</button><button type="button" className="action-link danger" onClick={() => void softDelete(task)}>Delete</button></>}</div></td>
            </tr>)}
          </tbody></table></div>
        )}
        {total > 0 && <div className="pagination"><span>Page {page} of {totalPages}</span><div><button type="button" className="button button-secondary button-small" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" className="button button-secondary button-small" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>}
      </section>

      {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
        <section className="modal-card modal-wide" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
          <div className="modal-heading"><div><span className="eyebrow">TASK DETAILS</span><h2 id="task-modal-title">{editing ? 'Edit task' : 'Create task'}</h2></div><button className="icon-button" type="button" onClick={() => setModalOpen(false)} aria-label="Close dialog">×</button></div>
          <form onSubmit={submitForm} className="form-stack">
            <label className="form-field"><span>Task title</span><input required minLength={3} maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="What needs to get done?" /></label>
            <label className="form-field"><span>Project</span><select required value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}><option value="">Select a project</option>{projects.filter((project) => project.status === 'active' || (editing && project._id === form.projectId)).map((project) => <option key={project._id} value={project._id}>{project.name}{project.status === 'archived' ? ' (archived)' : ''}</option>)}</select></label>
            <label className="form-field"><span>Description <small>(optional)</small></span><textarea rows={3} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Add context or notes..." /></label>
            <div className="form-two-columns"><label className="form-field"><span>Status</span><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option></select></label><label className="form-field"><span>Priority</span><select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label></div>
            <div className="form-two-columns"><label className="form-field"><span>Due date <small>(optional)</small></span><input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></label><label className="form-field"><span>Tags <small>(comma separated)</small></span><input value={form.tagsText} onChange={(e) => setForm({ ...form, tagsText: e.target.value })} placeholder="design, frontend, review" /></label></div>
            {error && <ErrorBanner>{error}</ErrorBanner>}
            <div className="modal-actions"><button className="button button-secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Create task'}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}
