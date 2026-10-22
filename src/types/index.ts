export interface User {
    fullName: string
    email: string
}

export interface AuthResponse {
    token: string
    fullName: string
    email: string
}

export type TaskStatus = 'Todo' | 'InProgress' | 'Done'
export type TaskPriority = 'Low' | 'Medium' | 'High'

export interface Task {
    id: number
    title: string
    description: string
    status: TaskStatus
    priority: TaskPriority
    dueDate: string | null
    createdAt: string
    projectId: number | null
    projectName: string | null
}

export interface CreateTaskRequest {
    title: string
    description: string
    priority: TaskPriority
    dueDate?: string
    projectId?: number
}

export interface UpdateTaskRequest {
    title?: string
    description?: string
    status?: TaskStatus
    priority?: TaskPriority
    dueDate?: string
    projectId?: number
}

export interface Project {
    id: number
    name: string
    description: string
    createdAt: string
    taskCount: number
}

export interface CreateProjectRequest {
    name: string
    description: string
}