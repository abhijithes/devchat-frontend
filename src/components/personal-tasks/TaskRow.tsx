import { motion } from "framer-motion";
import { Calendar, CheckCircle2, Circle, Pencil, Trash2 } from "lucide-react";
import type { Task } from "../../types/personal-tasks";
import { priorityStyles } from "./priorityStyles";

const formatDate = (iso?: string) => {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
};

const isOverdue = (iso?: string, completed?: boolean) => {
  if (!iso || completed) return false;
  return new Date(iso).getTime() < Date.now() - 86_400_000;
};

export const TaskRow: React.FC<{
  task: Task;
  busy?: boolean;
  onToggle: (id: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
}> = ({ task, busy, onToggle, onEdit, onDelete }) => {
  const p = priorityStyles[task.priority];
  const overdue = isOverdue(task.dueDate, task.completed);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: busy ? 0.6 : 1, y: 0 }}
      exit={{ opacity: 0, x: -12, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="group flex items-start gap-3 p-4 rounded-xl bg-white ring-1 ring-zinc-200/70
                 hover:ring-zinc-300 hover:shadow-sm transition-all"
    >
      <button
        onClick={() => onToggle(task.id)}
        disabled={busy}
        className="shrink-0 mt-0.5 disabled:cursor-wait"
        aria-label={task.completed ? "Mark incomplete" : "Mark complete"}
      >
        {task.completed ? (
          <CheckCircle2 size={20} className="text-emerald-500" />
        ) : (
          <Circle
            size={20}
            className="text-zinc-300 group-hover:text-zinc-400 transition-colors"
          />
        )}
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <p
            className={`text-sm font-medium leading-snug break-words ${
              task.completed ? "line-through text-zinc-400" : "text-zinc-900"
            }`}
          >
            {task.title}
          </p>

          <div className="flex items-center gap-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
            <button
              onClick={() => onEdit(task)}
              disabled={busy}
              className="p-1.5 rounded-md hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 disabled:opacity-50"
              aria-label="Edit"
            >
              <Pencil size={14} />
            </button>
            <button
              onClick={() => onDelete(task.id)}
              disabled={busy}
              className="p-1.5 rounded-md hover:bg-rose-50 text-zinc-500 hover:text-rose-600 disabled:opacity-50"
              aria-label="Delete"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {task.description && (
          <p
            className={`mt-1 text-xs leading-relaxed break-words ${
              task.completed ? "text-zinc-300" : "text-zinc-500"
            }`}
          >
            {task.description}
          </p>
        )}

        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium ${p.bg} ${p.text}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${p.dot}`} />
            {task.priority}
          </span>

          {task.dueDate && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                overdue
                  ? "bg-rose-50 text-rose-600"
                  : "bg-zinc-100 text-zinc-500"
              }`}
            >
              <Calendar size={11} />
              {formatDate(task.dueDate)}
              {overdue && " · overdue"}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
};
