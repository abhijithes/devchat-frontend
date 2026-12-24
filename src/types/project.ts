import type { BaseUserInfo } from "../constant/types";

export type UserRole = "member" | "manager" | "owner" | "admin";

export interface ProjectSummary {
    _id: string;
    name: string;
    description: string;
    updatedAt: string;
}

export interface PinnedProject {
    _id: string;
    role: string;
    /** Missing when the project was deleted, on older servers. */
    project: ProjectSummary | null;
}

/** A file on a project or a task. */
export interface StoredDocument {
    _id?: string;
    fileName: string;
    originalName: string;
    fileUrl: string;
}

export interface Project {
    _id: string;
    name: string;
    description: string;
    /** True means active. */
    status: boolean;
    expectedDays?: number;
    createdBy?: string | null;
    assignedUsersData?: BaseUserInfo[];
    managersData?: BaseUserInfo[];
    documents?: StoredDocument[];
    createdAt?: string;
    updatedAt?: string;
    userRole?: UserRole;
}

export interface ProjectNames {
    projects: { _id: string; name: string }[];
    assignedProjects: { _id: string; name: string }[];
}

export interface NewProject {
    name: string;
    expectedDays: number;
    assignedUsers: string[];
    description: string;
    documents: StoredDocument[];
}

export interface ProjectChanges {
    name: string;
    expectedDays: number | "";
    description: string;
}
