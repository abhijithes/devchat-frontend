export type Priority = "low" | "medium" | "high";

/** A task of your own to-do list. The tasks of a project are in task.ts. */
export interface Task {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  priority: Priority;
  /** ISO date */
  dueDate?: string;
  /** Milliseconds since 1970 */
  createdAt: number;
}

export interface TaskInput {
  title: string;
  description?: string;
  priority: Priority;
  /** ISO date. null removes it. */
  dueDate?: string | null;
}
