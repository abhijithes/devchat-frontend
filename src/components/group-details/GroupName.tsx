import { Pencil } from "lucide-react";
import { useState, type FormEvent } from "react";
import { renameGroup } from "../../services/chat-service";
import type { ChatsListType } from "../../types/chat";
import { memberCount } from "../../utils/memberCount";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import { useGroupChange } from "./useGroupChange";

/** The group's name, which an admin can change in place. */
const GroupName = ({ chat, canEdit }: { chat: ChatsListType; canEdit: boolean }) => {
    const { showSnackBar } = useSnackBar();
    // What is being typed, or null while nobody edits
    const [draft, setDraft] = useState<string | null>(null);

    const { mutate: rename, isPending } = useGroupChange((name: string) => renameGroup(chat.roomId, name), {
        onSaved: () => showSnackBar("The group name was changed", "info", 3000),
        failed: "The name couldn't be changed. Please try again.",
    });

    const stopEditing = () => setDraft(null);

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        const name = draft?.trim();
        if (!name) return;
        if (name === chat.name) stopEditing();
        else rename(name, { onSuccess: stopEditing });
    };

    if (canEdit && draft !== null) {
        return (
            <form onSubmit={handleSubmit} className="w-full text-left">
                <label htmlFor="group-details-name" className="input-label">
                    Group name
                </label>
                <input
                    id="group-details-name"
                    autoFocus
                    autoComplete="off"
                    maxLength={200}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    className="input-field mt-1"
                />
                <div className="flex gap-2.5 mt-3.5">
                    <button
                        type="button"
                        onClick={stopEditing}
                        disabled={isPending}
                        className="flex-1 !py-2.5 input-grad-btn-invert disabled:opacity-40"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isPending || !draft.trim()}
                        className="flex-1 !py-2.5 input-grad-btn disabled:opacity-40"
                    >
                        {isPending ? "Saving..." : "Save"}
                    </button>
                </div>
            </form>
        );
    }

    return (
        <>
            {/* The padding is as wide as the button, so the name stays in the middle. */}
            <div className={`max-w-full flex items-center gap-0.5 ${canEdit ? "pl-11.5" : ""}`}>
                <p className="min-w-0 text-[21px] leading-snug font-semibold wrap-anywhere">{chat.name || "Group"}</p>
                {canEdit && (
                    <button
                        type="button"
                        onClick={() => setDraft(chat.name ?? "")}
                        aria-label="Edit the group name"
                        className="size-11 shrink-0 centered rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                    >
                        <Pencil size={18} />
                    </button>
                )}
            </div>
            <p className="text-sm text-zinc-500">{memberCount(chat)}</p>
        </>
    );
};

export default GroupName;
