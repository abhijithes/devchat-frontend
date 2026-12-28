import { useCallback, useEffect, useState } from "react";
import taskService from "../../services/personal-tasks-service";
import type { Task, TaskInput } from "../../types/personal-tasks";
import { errorMessage } from "../../utils/error-message";

/** Your own to-do list, and every change to it. */
export const usePersonalTaskList = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

  const fail = (err: unknown, fallback: string) => setError(errorMessage(err, fallback));

  const replace = (id: string, change: (task: Task) => Task) =>
    setTasks((prev) => prev.map((task) => (task.id === id ? change(task) : task)));

  const load = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setTasks(await taskService.getAll());
    } catch (err) {
      fail(err, "Failed to load tasks");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Adds a task, or changes the one with this id. Answers whether it worked. */
  const save = async (data: TaskInput, id?: string): Promise<boolean> => {
    setSubmitting(true);
    try {
      if (id) {
        const updated = await taskService.update(id, data);
        replace(id, () => updated);
      } else {
        const created = await taskService.create(data);
        setTasks((prev) => [created, ...prev]);
      }
      return true;
    } catch (err) {
      fail(err, "Failed to save task");
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const toggle = async (id: string) => {
    const flip = (task: Task) => ({ ...task, completed: !task.completed });

    setBusyIds((prev) => new Set(prev).add(id));
    replace(id, flip);
    try {
      const updated = await taskService.toggle(id);
      replace(id, () => updated);
    } catch (err) {
      replace(id, flip);
      fail(err, "Failed to update task");
    } finally {
      setBusyIds((prev) => new Set([...prev].filter((busyId) => busyId !== id)));
    }
  };

  const remove = async (id: string) => {
    const before = tasks;
    setTasks((prev) => prev.filter((task) => task.id !== id));
    try {
      await taskService.remove(id);
    } catch (err) {
      setTasks(before);
      fail(err, "Failed to delete task");
    }
  };

  return { tasks, loading, refreshing, error, submitting, busyIds, load, save, toggle, remove };
};
