import { useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Plus, RefreshCw, Search } from "lucide-react";
import type { Task, TaskInput } from "../../types/personal-tasks";
import DialogueBox from "../dailogue-box/dialogueBox";
import { EmptyState, ErrorBanner, TaskSkeleton, type Filter } from "./ListStates";
import { TaskForm } from "./TaskForm";
import { TaskRow } from "./TaskRow";
import { usePersonalTaskList } from "./usePersonalTaskList";

const PersonalTasks = () => {
  const { tasks, loading, refreshing, error, submitting, busyIds, load, save, toggle, remove } = usePersonalTaskList();

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  const openForm = (task: Task | null) => {
    setEditing(task);
    setModalOpen(true);
  };
  const closeForm = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const handleSave = async (data: TaskInput) => {
    if (await save(data, editing?.id)) closeForm();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (filter === "active") return !t.completed;
        if (filter === "completed") return t.completed;
        return true;
      })
      .filter((t) => {
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          (t.description?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.createdAt - a.createdAt;
      });
  }, [tasks, filter, search]);

  const counts = useMemo(
    () => ({
      all: tasks.length,
      active: tasks.filter((t) => !t.completed).length,
      completed: tasks.filter((t) => t.completed).length,
    }),
    [tasks],
  );

  const hasSearch = search.trim().length > 0;

  return (
    <div className="h-full ">
      <div className="max-w-2xl mx-auto">
        {/* ===== Header ===== */}
        <div className="flex items-start justify-between mb-8 gap-3">
          <div>
            <h1 className="text-sm tracking-tight">
              Your personal Tasks / Todo managers
            </h1>
            <p className="text-sm text-zinc-500 mt-1">
              {counts.active === 0
                ? "All done. Nice work."
                : `${counts.active} task${counts.active === 1 ? "" : "s"} left`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => load({ silent: true })}
              disabled={loading || refreshing}
              aria-label="Refresh tasks"
              title="Refresh"
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl
                         bg-white ring-1 ring-zinc-200 text-zinc-600
                         hover:bg-zinc-100 hover:text-zinc-900
                         disabled:opacity-50 disabled:cursor-wait
                         transition-all"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
            </button>

            <button
              onClick={() => openForm(null)}
              className="input-grad-btn group inline-flex items-center gap-2 px-4 py-2.5
                         rounded-xl bg-zinc-900 text-white text-sm font-medium
                         hover:bg-zinc-800 shadow-sm transition-all"
            >
              <Plus
                size={16}
                className="transition-transform group-hover:rotate-90"
              />
              New task
            </button>
          </div>
        </div>

        {/* ===== Error ===== */}
        {error && (
          <div className="mb-5">
            <ErrorBanner message={error} onRetry={() => load()} />
          </div>
        )}

        {/* ===== Toolbar ===== */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-5">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks…"
              className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-white ring-1 ring-zinc-200
                         focus:ring-2 focus:ring-blue-500 outline-none transition-all"
            />
          </div>

          <div className="inline-flex items-center gap-0.5 p-1 bg-white rounded-xl ring-1 ring-zinc-200">
            {(["all", "active", "completed"] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-all ${
                  filter === f
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100"
                }`}
              >
                {f}
                <span
                  className={`ml-1.5 text-[10px] ${
                    filter === f ? "text-white/60" : "text-zinc-400"
                  }`}
                >
                  {counts[f]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* ===== Task list ===== */}
        <div className="flex flex-col gap-2">
          {loading ? (
            <TaskSkeleton rows={4} />
          ) : (
            <AnimatePresence mode="popLayout">
              {filtered.length === 0 ? (
                <EmptyState key="empty" filter={filter} hasSearch={hasSearch} />
              ) : (
                filtered.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    busy={busyIds.has(task.id)}
                    onToggle={toggle}
                    onEdit={openForm}
                    onDelete={remove}
                  />
                ))
              )}
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* ===== Modal ===== */}
      <DialogueBox
        opened={modalOpen}
        onClose={() => {
          if (!submitting) closeForm();
        }}
        heading={editing ? "Edit task" : "New task"}
        className="w-[30rem] max-w-[92vw]"
      >
        <TaskForm
          key={editing?.id ?? "new"}
          initial={editing}
          submitting={submitting}
          onCancel={closeForm}
          onSave={handleSave}
        />
      </DialogueBox>
    </div>
  );
};

export default PersonalTasks;
