import { NotebookPen, ScrollText, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteCallNotes, writeNotesAgain } from "../../services/call-notes-service";
import type { CallNotes } from "../../types/call";
import DeleteConfirmation from "../Conformation/DeleteConformation";
import Spinner from "../loaders/Spinner";
import SuggestedTask from "./SuggestedTask";
import { useNotesChange } from "./useNotesChange";

interface CallNotesCardProps {
    notes: CallNotes;
    roomId: string;
    canCreateTasks: boolean;
    onAddTask: (suggestionId: string) => void;
    onOpenTask: (taskId: string) => void;
    /** Shows everything that was said. */
    onRead: (notesId: string) => void;
}

const HEAD_BUTTON = "size-10 shrink-0 centered rounded-full text-violet-800 hover:bg-violet-100 transition-colors cursor-pointer";

const NOTHING = {
    silent: "Nobody said anything while notes were taken.",
    unclear: "What was said couldn't be written down.",
};

/** Below a call in the chat: what it was about, and the tasks that came out of it. */
const CallNotesCard = ({ notes, roomId, canCreateTasks, onAddTask, onOpenTask, onRead }: CallNotesCardProps) => {
    const { _id, state, summary, points, suggestions, gaps, wasIn } = notes;
    const [isDeleting, setIsDeleting] = useState(false);
    const { mutate: change, isPending } = useNotesChange(roomId, "That didn't work. Please try again.");
    const hasOpenTasks = suggestions.some(({ task, isSkipped }) => !task && !isSkipped);

    return (
        <section aria-label="Call notes" className="w-full max-w-130 mx-auto mt-1 mb-4 rounded-2xl border border-zinc-200 bg-zinc-50 text-black overflow-hidden animate-rise-in">
            <header className="flex items-center gap-2.5 pl-4 pr-2 min-h-12 bg-violet-50 text-violet-900">
                <NotebookPen size={18} aria-hidden="true" className="shrink-0" />
                <h3 className="flex-1 min-w-0 truncate text-[15px] font-semibold">Call notes</h3>
                {wasIn && (state === "ready" || state === "failed") && (
                    <button type="button" onClick={() => onRead(_id)} aria-label="Read everything that was said" title="Everything that was said" className={HEAD_BUTTON}>
                        <ScrollText size={18} />
                    </button>
                )}
                {wasIn && state !== "writing" && (
                    <button type="button" onClick={() => setIsDeleting(true)} aria-label="Delete these notes" title="Delete" className={HEAD_BUTTON}>
                        <Trash2 size={18} />
                    </button>
                )}
            </header>

            <div className="px-4 py-3.5">
                {state === "writing" && (
                    <p role="status" className="flex items-center gap-3 text-sm text-zinc-600">
                        <Spinner style="w-5 h-5" /> Writing the notes. This takes a moment.
                    </p>
                )}
                {state === "empty" && <p className="text-sm text-zinc-600">{gaps > 0 ? NOTHING.unclear : NOTHING.silent}</p>}
                {state === "failed" && (
                    <p className="flex flex-wrap items-center gap-x-3 text-sm text-zinc-600">
                        The summary couldn't be written.
                        {wasIn && (
                            <button
                                type="button"
                                onClick={() => change(() => writeNotesAgain(_id))}
                                disabled={isPending}
                                className="min-h-10 font-semibold text-violet-700 hover:underline cursor-pointer disabled:opacity-50"
                            >
                                Try again
                            </button>
                        )}
                    </p>
                )}
                {state === "ready" && (
                    <>
                        <p className="text-[15px] leading-relaxed wrap-anywhere">{summary}</p>
                        {points.length > 0 && (
                            <ul className="mt-2.5 pl-4.5 space-y-1 list-disc marker:text-violet-600 text-sm text-zinc-700">
                                {points.map((point) => (
                                    <li key={point} className="wrap-anywhere">
                                        {point}
                                    </li>
                                ))}
                            </ul>
                        )}
                        {suggestions.length > 0 && (
                            <>
                                <h4 className="mt-4 mb-2 text-sm font-semibold text-zinc-600">Suggested tasks</h4>
                                <ul aria-label="Suggested tasks" className="space-y-2">
                                    {suggestions.map((suggestion) => (
                                        <SuggestedTask
                                            key={suggestion._id}
                                            suggestion={suggestion}
                                            notesId={_id}
                                            roomId={roomId}
                                            canSkip={wasIn}
                                            onAdd={canCreateTasks ? () => onAddTask(suggestion._id) : undefined}
                                            onOpenTask={onOpenTask}
                                        />
                                    ))}
                                </ul>
                                {!canCreateTasks && hasOpenTasks && (
                                    <p className="mt-2 text-[13px] text-zinc-500">Someone who owns or manages a project can add these to it.</p>
                                )}
                            </>
                        )}
                        <p className="mt-3.5 text-[13px] text-zinc-500">
                            Written by a computer, so names and days can be wrong.{gaps > 0 && " Some of what was said is missing."}
                        </p>
                    </>
                )}
            </div>

            {isDeleting && (
                <DeleteConfirmation
                    message="The summary, the suggested tasks and everything that was said are deleted for everyone. Tasks that were added stay."
                    onCancel={() => setIsDeleting(false)}
                    onConfirm={() => change(() => deleteCallNotes(_id), { onSettled: () => setIsDeleting(false) })}
                    isDeleting={isPending}
                />
            )}
        </section>
    );
};

export default CallNotesCard;
