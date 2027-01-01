import { CalendarDays, Plus } from "lucide-react";
import { skipSuggestion } from "../../services/call-notes-service";
import type { CallSuggestion } from "../../types/call";
import { fullName } from "../../utils/fullName";
import TaskTag from "../message-task/TaskTag";
import Avatar from "../userIcon/Avatar";
import { useNotesChange } from "./useNotesChange";

interface SuggestedTaskProps {
    suggestion: CallSuggestion;
    notesId: string;
    roomId: string;
    /** Missing for someone who can't create tasks in any project. */
    onAdd?: () => void;
    /** Only people who were in the call skip one. */
    canSkip: boolean;
    onOpenTask: (taskId: string) => void;
}

/** "Fri, 2 Jan". The day stands for itself, so it is the same in every time zone. */
const formatDay = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** A task that came up in the call, to add to a project or to skip. */
const SuggestedTask = ({ suggestion, notesId, roomId, onAdd, canSkip, onOpenTask }: SuggestedTaskProps) => {
    const { _id, name, details, assignee, dueDate, isSkipped, task } = suggestion;
    const { mutate: change, isPending } = useNotesChange(roomId, "That didn't work. Please try again.");
    const setSkipped = (isSkipped: boolean) => change(() => skipSuggestion(notesId, _id, isSkipped));

    if (isSkipped && !task) {
        return (
            <li className="flex items-center gap-3 px-3.5 py-2 rounded-xl border border-dashed border-zinc-300 text-sm text-zinc-500">
                <span className="flex-1 min-w-0 truncate">Skipped: {name}</span>
                {canSkip && (
                    <button
                        type="button"
                        onClick={() => setSkipped(false)}
                        disabled={isPending}
                        aria-label={`Bring back: ${name}`}
                        className="shrink-0 min-h-10 px-1 font-medium text-violet-700 hover:underline cursor-pointer disabled:opacity-50"
                    >
                        Bring back
                    </button>
                )}
            </li>
        );
    }

    return (
        <li className="px-3.5 py-3 rounded-xl border border-zinc-200 bg-white">
            <p className="text-[15px] font-medium wrap-anywhere">{name}</p>
            {details && <p className="mt-0.5 text-sm text-zinc-600 wrap-anywhere">{details}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="flex-1 min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-zinc-600">
                    {assignee ? (
                        <span className="flex items-center gap-1.5 min-w-0">
                            <Avatar name={assignee.firstName} picture={assignee.profilePicture} style="size-6 text-[11px]" />
                            <span className="truncate">{fullName(assignee)}</span>
                        </span>
                    ) : (
                        <span>Nobody named</span>
                    )}
                    {dueDate && (
                        <span className="flex items-center gap-1 whitespace-nowrap">
                            <CalendarDays size={14} aria-hidden="true" />
                            {formatDay(dueDate)}
                        </span>
                    )}
                </span>
                {task ? (
                    <TaskTag task={task} onOpen={onOpenTask} />
                ) : (
                    <span className="shrink-0 flex items-center gap-1">
                        {canSkip && (
                            <button
                                type="button"
                                onClick={() => setSkipped(true)}
                                disabled={isPending}
                                aria-label={`Skip: ${name}`}
                                className="min-h-10 px-3 rounded-full text-sm font-medium text-zinc-600 hover:bg-zinc-100 transition-colors cursor-pointer disabled:opacity-50"
                            >
                                Skip
                            </button>
                        )}
                        {onAdd && (
                            <button
                                type="button"
                                onClick={onAdd}
                                aria-label={`Add task: ${name}`}
                                className="min-h-10 pl-3 pr-4 flex items-center gap-1.5 rounded-full bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors cursor-pointer"
                            >
                                <Plus size={16} aria-hidden="true" /> Add
                            </button>
                        )}
                    </span>
                )}
            </div>
        </li>
    );
};

export default SuggestedTask;
