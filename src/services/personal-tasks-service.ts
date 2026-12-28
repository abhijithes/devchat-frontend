import { endpoints } from "../constant/constant";
import type { Task, TaskInput } from "../types/personal-tasks";
import api from "../utils/axios";

const BASE = endpoints.personaTasks;

const taskService = {
  getAll: async (): Promise<Task[]> => {
    const { data } = await api.get<Task[]>(BASE);
    // Without a server address, the app gets its own page as the answer.
    return Array.isArray(data) ? data : [];
  },

  create: async (task: TaskInput): Promise<Task> => {
    const { data } = await api.post<Task>(BASE, task);
    return data;
  },

  update: async (id: string, task: TaskInput): Promise<Task> => {
    const { data } = await api.put<Task>(`${BASE}/${id}`, task);
    return data;
  },

  toggle: async (id: string): Promise<Task> => {
    const { data } = await api.patch<Task>(`${BASE}/${id}/toggle`);
    return data;
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`${BASE}/${id}`);
  },
};

export default taskService;
