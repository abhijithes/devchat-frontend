import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { Priority, Task, TaskInput } from "../../types/personal-tasks";
import DvcCalander from "../dvc-calander/DvcCalander";
import { priorityStyles } from "./priorityStyles";

export const TaskForm: React.FC<{
  initial?: Task | null;
  submitting?: boolean;
  onCancel: () => void;
  onSave: (data: TaskInput) => void;
}> = ({ initial, submitting, onCancel, onSave }) => {
  const [title, setTitle] = useState(initial?.title || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [priority, setPriority] = useState<Priority>(
    initial?.priority || "medium",
  );
  const [dueDate, setDueDate] = useState<string>(initial?.dueDate ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    onSave({
      title: title.trim(),
      // An empty field has to be sent when editing, or the old value stays.
      description: description.trim() || (initial ? "" : undefined),
      priority,
      dueDate: dueDate || (initial ? null : undefined),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 w-[28rem] max-w-full"
    >
      <div>
        <label className="text-xs font-medium text-zinc-600 mb-1.5 block">
          Title
        </label>
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What needs to be done?"
          className="w-full px-3 py-2.5 text-sm rounded-lg bg-zinc-50 ring-1 ring-zinc-200
                     focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all"
        />
      </div>

      <div>
        <label className="text-xs font-medium text-zinc-600 mb-1.5 block">
          Description <span className="text-zinc-400">(optional)</span>
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="Add details…"
          className="w-full px-3 py-2.5 text-sm rounded-lg resize-none bg-zinc-50 ring-1 ring-zinc-200
                     focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-zinc-600 mb-1.5 block">
            Priority
          </label>
          <div className="flex gap-1.5">
            {(["low", "medium", "high"] as Priority[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`flex-1 px-2 py-2 text-xs font-medium rounded-lg transition-all capitalize ${
                  priority === p
                    ? `${priorityStyles[p].bg} ${priorityStyles[p].text} ring-1 ring-current`
                    : "bg-zinc-50 text-zinc-500 ring-1 ring-zinc-200 hover:bg-zinc-100"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-600 mb-1.5 block">
            Due date
          </label>
          <DvcCalander
            mode="single"
            value={dueDate ? new Date(dueDate) : undefined}
            onChange={(v) => {
              const d = v instanceof Date ? v : undefined;
              setDueDate(d ? d.toISOString() : "");
            }}
            minDate={new Date()}
            placeholder="Pick a due date"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 mt-1">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="px-4 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 rounded-lg transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!title.trim() || submitting}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg
                     bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          {submitting && <Loader2 size={14} className="animate-spin" />}
          {initial ? "Save changes" : "Add task"}
        </button>
      </div>
    </form>
  );
};
