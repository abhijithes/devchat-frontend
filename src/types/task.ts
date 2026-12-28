import type { BaseUserInfo } from "../constant/types";
import type { StoredDocument, UserRole } from "./project";

/** A task of a project. Your own to-do list is in personal-tasks.ts. */
export interface Task {
    _id: string;
    taskId: string;
    name: string;
    priority: string;
    status: string;
    /** Missing when nobody has the task. */
    assignee?: BaseUserInfo | null;
    assigner?: BaseUserInfo | null;
    dueDate?: string | null;
}

/** What the form for a new or changed task sends. */
export interface TaskInput {
    taskId: string;
    name: string;
    priority: string;
    status: string;
    assignee: { _id: string; email: string };
    dueDate: string;
}

export interface TaskPreview {
    _id: string;
    name: string;
    status: string;
    priority: "urgent" | "required" | "completed";
    taskId: string;
}

export interface TaskPage {
    project: { name: string; createdAt: string; updatedAt: string; createdBy?: { _id: string; email: string } | null };
    data: Task[];
    userRole: UserRole;
    page: number;
    limit: number;
    totalTasks: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
    members: BaseUserInfo[];
}

export interface TaskComment {
    _id: string;
    comment: string;
    creator?: BaseUserInfo | null;
    createdAt: string;
}

export interface TaskDetails extends Task {
    project: { _id: string; name: string; description: string };
    progressPercentage: number;
    documents: StoredDocument[];
    comments: TaskComment[];
    createdAt: string;
    updatedAt: string;
    taskDescription: string;
}
