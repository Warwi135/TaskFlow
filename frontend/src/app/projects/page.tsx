'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { Project } from '@/types';
import { EmptyState, ErrorBanner, LoadingState, StatusBadge } from '@/components/ui';

const blankForm = { name: '', description: '', color: '#6D5CE8' };

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [status, setStatus] = useState<'all' | 'active' | 'archived'>('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form, setForm] = useState(blankForm);
  const requestSequence = useRef(0);

  const loadProjects = useCallback(async () => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError('');
    try {
      const data = await api.getProjects(status === 'all' ? undefined : status);
      if (requestId === requestSequence.current) setProjects(data);
    } catch (err) {
      if (requestId === requestSequence.current) {
        setError(err instanceof ApiError ? err.message : 'Gagal mengambil daftar project.');
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void loadProjects();
    return () => { requestSequence.current += 1; };
  }, [loadProjects]);

  function openCreate() {
    setEditing(null);
    setForm(blankForm);
    setModalOpen(true);
  }

  function openEdit(project: Project) {
    setEditing(project);
    setForm({ name: project.name, description: project.description ?? '', color: project.color });
    setModalOpen(true);
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) await api.updateProject(editing._id, form);
      else await api.createProject(form);
      setModalOpen(false);
      setNotice(editing ? 'Project berhasil diperbarui.' : 'Project berhasil dibuat.');
      await loadProjects();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan project.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive(project: Project) {
    const nextStatus = project.status === 'active' ? 'archived' : 'active';
    try {
      await api.updateProject(project._id, { status: nextStatus });
      setNotice(nextStatus === 'archived' ? 'Project diarsipkan.' : 'Project dipulihkan ke daftar aktif.');
      await loadProjects();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengubah status project.');
    }
  }

  async function deleteProject(project: Project) {
    const confirmed = window.confirm(`Hapus project “${project.name}” beserta seluruh task di dalamnya? Tindakan ini tidak dapat dibatalkan.`);
    if (!confirmed) return;
    try {
      const result = await api.deleteProject(project._id);
      setNotice(`Project dihapus. ${result.deletedTasks} task terkait ikut dihapus permanen.`);
      await loadProjects();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menghapus project.');
    }
  }

  return (
    <div className="page-stack">
      <div className="page-toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Project status">
          {(['all', 'active', 'archived'] as const).map((value) => <button key={value} type="button" className={`filter-tab${status === value ? ' selected' : ''}`} onClick={() => setStatus(value)}>{value === 'all' ? 'All projects' : value === 'active' ? 'Active' : 'Archived'}</button>)}
        </div>
        <button className="button button-primary" type="button" onClick={openCreate}><span>＋</span> New project</button>
      </div>
      {notice && <div className="success-banner"><span>✓</span>{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {loading ? <LoadingState label="Loading projects..." /> : projects.length === 0 ? (
        <EmptyState title="No projects found" description="Create a project to organize tasks, set a color, and track completion." action={<button className="button button-primary" onClick={openCreate} type="button">Create your first project</button>} />
      ) : (
        <div className="projects-grid">
          {projects.map((project) => (
            <article className="project-card" key={project._id}>
              <div className="project-card-top"><span className="project-card-color" style={{ background: project.color }} /><StatusBadge status={project.status} /><button className="icon-button" type="button" aria-label={`More actions for ${project.name}`} onClick={() => openEdit(project)}>···</button></div>
              <h3>{project.name}</h3>
              <p className="project-description">{project.description || 'No description provided.'}</p>
              <div className="project-card-stats"><div><strong>{project.totalTasks ?? 0}</strong><span>Total tasks</span></div><div><strong>{project.completedTasks ?? 0}</strong><span>Completed</span></div><div><strong>{project.completionRate ?? 0}%</strong><span>Progress</span></div></div>
              <div className="progress-track project-card-progress"><span style={{ width: `${project.completionRate ?? 0}%`, background: project.color }} /></div>
              <div className="project-card-actions"><button type="button" className="button button-secondary button-small" onClick={() => openEdit(project)}>Edit details</button><button type="button" className="button button-quiet button-small" onClick={() => void toggleArchive(project)}>{project.status === 'active' ? 'Archive' : 'Activate'}</button><button type="button" className="button button-danger-quiet button-small" onClick={() => void deleteProject(project)}>Delete</button></div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
        <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="project-modal-title">
          <div className="modal-heading"><div><span className="eyebrow">PROJECT DETAILS</span><h2 id="project-modal-title">{editing ? 'Edit project' : 'Create project'}</h2></div><button className="icon-button" type="button" onClick={() => setModalOpen(false)} aria-label="Close dialog">×</button></div>
          <form onSubmit={submitForm} className="form-stack">
            <label className="form-field"><span>Project name</span><input required minLength={3} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Website redesign" /></label>
            <label className="form-field"><span>Description <small>(optional)</small></span><textarea maxLength={500} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What is this project about?" /></label>
            <label className="form-field color-field"><span>Label color</span><input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} /><code>{form.color.toUpperCase()}</code></label>
            {error && <ErrorBanner>{error}</ErrorBanner>}
            <div className="modal-actions"><button className="button button-secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Create project'}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}
