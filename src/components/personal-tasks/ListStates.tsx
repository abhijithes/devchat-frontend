import { motion } from "framer-motion";
import { AlertCircle, Inbox } from "lucide-react";

export type Filter = "all" | "active" | "completed";

export const EmptyState: React.FC<{ filter: Filter; hasSearch: boolean }> = ({
  filter,
  hasSearch,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    className="flex flex-col items-center justify-center py-20 text-center"
  >
    <div className="w-14 h-14 rounded-2xl bg-zinc-100 flex items-center justify-center mb-4">
      <Inbox size={22} className="text-zinc-400" />
    </div>
    <p className="text-zinc-700 font-medium">
      {hasSearch
        ? "No matching tasks"
        : filter === "completed"
          ? "Nothing completed yet"
          : filter === "active"
            ? "All caught up"
            : "No tasks yet"}
    </p>
    <p className="text-sm text-zinc-400 mt-1 max-w-xs">
      {hasSearch
        ? "Try a different search term."
        : "Add your first task to get started."}
    </p>
  </motion.div>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div className="flex items-center gap-3 p-3 rounded-xl bg-rose-50 ring-1 ring-rose-200 text-rose-700 text-sm">
    <AlertCircle size={16} />
    <span className="flex-1">{message}</span>
    {onRetry && (
      <button
        onClick={onRetry}
        className="text-xs font-medium px-2.5 py-1 rounded-md bg-rose-100 hover:bg-rose-200 transition-colors"
      >
        Retry
      </button>
    )}
  </div>
);

export const TaskSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="flex flex-col gap-2" aria-hidden="true">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="flex items-start gap-3 p-4 rounded-xl bg-white ring-1 ring-zinc-200/70 animate-pulse"
      >
        <div className="shrink-0 mt-0.5 w-5 h-5 rounded-full bg-zinc-200" />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="h-4 bg-zinc-200 rounded w-2/3" />
            <div className="flex items-center gap-1">
              <div className="w-6 h-6 rounded-md bg-zinc-100" />
              <div className="w-6 h-6 rounded-md bg-zinc-100" />
            </div>
          </div>
          <div className="mt-2 h-3 bg-zinc-100 rounded w-5/6" />
          <div className="flex items-center gap-2 mt-3">
            <div className="h-4 w-16 rounded-full bg-zinc-100" />
            <div className="h-4 w-20 rounded-full bg-zinc-100" />
          </div>
        </div>
      </div>
    ))}
  </div>
);
