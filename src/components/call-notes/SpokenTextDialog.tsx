import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useId } from "react";
import { getSpokenLines } from "../../services/call-notes-service";
import type { SpokenLine } from "../../types/call";
import { errorMessage } from "../../utils/error-message";
import { fullName } from "../../utils/fullName";
import { formatDuration } from "../call/useCallStatus";
import Overlay from "../group-details/Overlay";
import Spinner from "../loaders/Spinner";
import Avatar from "../userIcon/Avatar";

/** What someone said before the next one spoke, as one part. */
const inTurns = (lines: SpokenLine[]) => {
    const turns: { user: SpokenLine["user"]; at: number; texts: string[] }[] = [];
    for (const { user, at, text } of lines) {
        const last = turns.at(-1);
        if (last && last.user?._id === user?._id) last.texts.push(text);
        else turns.push({ user, at, texts: [text] });
    }
    return turns;
};

/** Everything that was said while notes were taken. */
const SpokenTextDialog = ({ notesId, onClose }: { notesId: string; onClose: () => void }) => {
    const id = useId();
    const { data: lines, error, refetch } = useQuery({ queryKey: ["spokenLines", notesId], queryFn: () => getSpokenLines(notesId) });

    return (
        <Overlay onClose={onClose} className="md:items-center md:p-5">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={id}
                className="w-full md:max-w-160 md:max-h-full flex flex-col bg-white md:rounded-2xl shadow-2xl transition-transform duration-200 ease-out starting:translate-y-full md:starting:translate-y-2 motion-reduce:transition-none"
            >
                <header className="shrink-0 flex items-center gap-2 pl-5.5 pr-3 pt-4 pb-3 border-b border-zinc-200">
                    <div className="flex-1 min-w-0">
                        <h2 id={id} className="text-xl font-semibold">
                            What was said
                        </h2>
                        <p className="text-sm text-zinc-500">Only the people who were in the call can read this.</p>
                    </div>
                    <button
                        type="button"
                        autoFocus
                        onClick={onClose}
                        aria-label="Close"
                        className="size-11 shrink-0 centered rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                    >
                        <X size={22} />
                    </button>
                </header>
                <div className="flex-1 min-h-0 overflow-y-auto px-5.5 py-5">
                    {error ? (
                        <p role="alert" className="text-sm text-red-600">
                            {errorMessage(error, "This couldn't be loaded.")}
                            <button type="button" onClick={() => refetch()} className="ml-2 font-semibold underline cursor-pointer">
                                Try again
                            </button>
                        </p>
                    ) : !lines ? (
                        <div className="centered py-8">
                            <Spinner />
                        </div>
                    ) : (
                        <ol className="space-y-5">
                            {inTurns(lines).map(({ user, at, texts }) => (
                                <li key={`${at}-${user?._id}`} className="flex gap-3">
                                    <Avatar name={user?.firstName ?? "?"} picture={user?.profilePicture} style="size-9 text-sm" />
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold">
                                            {user ? fullName(user) : "Someone"}
                                            <span className="ml-2 font-normal text-zinc-500 tabular-nums">{formatDuration(Math.floor(at))}</span>
                                        </p>
                                        <p className="mt-0.5 text-[15px] leading-relaxed text-zinc-800 wrap-anywhere">{texts.join(" ")}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    )}
                </div>
            </div>
        </Overlay>
    );
};

export default SpokenTextDialog;
