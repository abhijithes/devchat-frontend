import { endpoints } from "../constant/constant";
import type { StoredDocument } from "../types/project";
import type { NewTaskForm, TaskDetails, TaskInput, TaskPage } from "../types/task";
import api from "../utils/axios";

export interface TaskQuery {
    page: number;
    limit: number;
    search: string;
    sort: string;
}

export const getTasks = async (projectId: string, { page, limit, search, sort }: TaskQuery): Promise<TaskPage> => {
    const { data } = await api.get<TaskPage>(endpoints.getTasks(projectId, page, limit, search, sort));
    return data;
};

export const getNewTaskForm = async (projectId: string): Promise<NewTaskForm> => {
    const { data } = await api.get<NewTaskForm>(endpoints.newTaskForm(projectId));
    return data;
};

/** Answers the id of the new task. */
export const createTask = async (projectId: string, task: TaskInput): Promise<string> => {
    const { data } = await api.post<{ task: { _id: string } }>(endpoints.createTask(projectId), task);
    return data.task._id;
};

export const updateTask = async (projectId: string, id: string, task: TaskInput): Promise<void> => {
    await api.put(endpoints.updateTask(projectId, id), task);
};

/** Changes the status or the priority right in the table. */
export const setTaskField = async (
    projectId: string,
    id: string,
    field: "status" | "priority",
    value: string,
): Promise<void> => {
    await api.patch(endpoints.updateTask(projectId, id), { [field]: value });
};

export const deleteTask = async (projectId: string, id: string): Promise<void> => {
    await api.delete(endpoints.deleteTask(projectId, id));
};

export const getTaskDetails = async (id: string): Promise<TaskDetails> => {
    const { data } = await api.get<{ ticket: TaskDetails }>(endpoints.getTaskData(id));
    return data.ticket;
};

export const setTaskDescription = async (id: string, description: string): Promise<void> => {
    await api.patch(endpoints.UpdateTaskDescriptions(id), { description });
};

export const setTaskProgress = async (id: string, progressPercentage: number): Promise<void> => {
    await api.patch(endpoints.setTaskProgressStatus(id), { progressPercentage });
};

export const addTaskDocuments = async (id: string, documents: StoredDocument[]): Promise<void> => {
    await api.patch(endpoints.AddTaskDocument(id), documents);
};

export const deleteTaskDocument = async (id: string, documentId: string): Promise<void> => {
    await api.delete(endpoints.deleteTicketDoc(id, documentId));
};

export const addComment = async (id: string, commentContent: string): Promise<void> => {
    await api.post(endpoints.addComment(id), { commentContent });
};

export const editComment = async (id: string, commentId: string, commentContent: string): Promise<void> => {
    await api.patch(endpoints.editComment(id, commentId), { commentContent });
};

export const deleteComment = async (id: string, commentId: string): Promise<void> => {
    await api.delete(endpoints.deleteComment(id, commentId));
};
