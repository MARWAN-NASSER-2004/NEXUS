import api from '../api/axios'
import type {
    AuthResponse,
    Task,
    CreateTaskRequest,
    UpdateTaskRequest,
    Project,
    CreateProjectRequest,
} from '../types'

// ── Auth ──────────────────────────────────────────
export const authApi = {
    register: (data: { fullName: string; email: string; password: string }) =>
        api.post<AuthResponse>('/auth/register', data).then((r) => r.data),

    login: (data: { email: string; password: string }) =>
        api.post<AuthResponse>('/auth/login', data).then((r) => r.data),
}

// ── Tasks ─────────────────────────────────────────
export const tasksApi = {
    getAll: (params?: { status?: string; priority?: string; projectId?: number }) =>
        api.get<Task[]>('/tasks', { params }).then((r) => r.data),

    getById: (id: number) =>
        api.get<Task>(`/tasks/${id}`).then((r) => r.data),

    create: (data: CreateTaskRequest) =>
        api.post<Task>('/tasks', data).then((r) => r.data),

    update: (id: number, data: UpdateTaskRequest) =>
        api.put<Task>(`/tasks/${id}`, data).then((r) => r.data),

    delete: (id: number) =>
        api.delete(`/tasks/${id}`),
}

// ── Projects ──────────────────────────────────────
export const projectsApi = {
    getAll: () =>
        api.get<Project[]>('/projects').then((r) => r.data),

    create: (data: CreateProjectRequest) =>
        api.post<Project>('/projects', data).then((r) => r.data),

    delete: (id: number) =>
        api.delete(`/projects/${id}`),
    update: (id: number, data: { name?: string; description?: string }) =>
        api.put<Project>(`/projects/${id}`, data).then((r) => r.data),
}