import type { AnalyticsSummary, Paginated, Project, Task } from '@/types';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError('Tidak dapat terhubung ke API. Pastikan backend dan MongoDB sudah berjalan.', 0);
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const body = payload as { message?: string | string[]; error?: string } | null;
    const message = Array.isArray(body?.message)
      ? body.message.join(', ')
      : body?.message ?? body?.error ?? `Request gagal (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

export const api = {
  getProjects: (status?: 'active' | 'archived') =>
    request<Project[]>(`/projects${status ? `?status=${status}` : ''}`),
  getProject: (id: string) => request<Project>(`/projects/${id}`),
  createProject: (data: Partial<Project>) =>
    request<Project>('/projects', { method: 'POST', body: JSON.stringify(data) }),
  updateProject: (id: string, data: Partial<Project>) =>
    request<Project>(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteProject: (id: string) =>
    request<{ message: string; deletedTasks: number }>(`/projects/${id}`, { method: 'DELETE' }),
  getTasks: (params: Record<string, string | number | boolean | undefined>) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') query.set(key, String(value));
    }
    return request<Paginated<Task>>(`/tasks?${query.toString()}`);
  },
  getTask: (id: string) => request<Task>(`/tasks/${id}`),
  createTask: (data: Partial<Task> & { projectId: string }) =>
    request<Task>('/tasks', { method: 'POST', body: JSON.stringify(data) }),
  updateTask: (id: string, data: Partial<Task>) =>
    request<Task>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  softDeleteTask: (id: string) => request<{ message: string }>(`/tasks/${id}`, { method: 'DELETE' }),
  restoreTask: (id: string) => request<{ message: string }>(`/tasks/${id}/restore`, { method: 'PATCH' }),
  permanentDeleteTask: (id: string) =>
    request<{ message: string }>(`/tasks/${id}/permanent`, { method: 'DELETE' }),
  getAnalytics: () => request<AnalyticsSummary>('/analytics/summary'),
};
