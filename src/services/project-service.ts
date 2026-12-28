import { endpoints } from "../constant/constant";
import type { NewProject, Project, ProjectChanges, ProjectNames, StoredDocument } from "../types/project";
import type { TaskPreview } from "../types/task";
import api from "../utils/axios";

export const getProjectNames = async (): Promise<ProjectNames> => {
    const { data } = await api.get<ProjectNames>(endpoints.getAllProjectNames);
    return data;
};

export const getProject = async (id: string): Promise<Project> => {
    const { data } = await api.get<Project>(endpoints.getProjectById(id));
    return data;
};

/** The most urgent tasks of a project. */
export const getTaskPreview = async (projectId: string): Promise<TaskPreview[]> => {
    const { data } = await api.get<TaskPreview[]>(endpoints.getTaskPreview(projectId));
    return data;
};

export const createProject = async (project: NewProject): Promise<void> => {
    await api.post(endpoints.createProject, project);
};

export const updateProject = async (id: string, changes: ProjectChanges): Promise<void> => {
    await api.put(endpoints.updateProject(id), changes);
};

export const setProjectStatus = async (id: string, status: boolean): Promise<void> => {
    await api.patch(endpoints.updateProjectStatus(id), { status });
};

export const deleteProject = async (id: string): Promise<void> => {
    await api.delete(endpoints.deleteProject(id));
};

export const addPeople = async (id: string, role: "member" | "manager", userIds: string[]): Promise<void> => {
    await api.patch(role === "member" ? endpoints.addmember(id) : endpoints.addmanager(id), { userIds });
};

export const removePerson = async (id: string, role: "member" | "manager", userId: string): Promise<void> => {
    await api.patch(role === "member" ? endpoints.removeMember(id) : endpoints.removeManager(id), { userId });
};

export const addProjectDocuments = async (id: string, documents: StoredDocument[]): Promise<void> => {
    await api.patch(endpoints.addDoc(id), documents);
};

export const deleteProjectDocument = async (id: string, documentId: string): Promise<void> => {
    await api.delete(endpoints.deleteDoc(id, documentId));
};
