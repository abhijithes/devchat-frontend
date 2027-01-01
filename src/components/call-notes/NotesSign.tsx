import { NotebookPen } from "lucide-react";
import { useCall } from "../../contexts/CallContext";
import { useUsersInChat } from "../../contexts/chatListContext";
import { listNames } from "../../utils/listNames";
import { getUserPublicInfo } from "../../utils/token";

/** Below the time of the call: whether notes are taken, or who still has to agree. */
const NotesSign = () => {
    const { roomId, notes } = useCall();
    const { usersInChat } = useUsersInChat();
    if (!notes || notes.state === "off") return null;

    const myId = getUserPublicInfo()?.id;
    const members = usersInChat.find((chat) => chat.roomId === roomId)?.allMembers ?? [];
    const names = notes.waitingFor.map((id) => (id === myId ? "you" : (members.find(({ _id }) => _id === id)?.firstName ?? "someone")));

    return (
        <p role="status" className="mt-2.5 inline-flex max-w-full items-center gap-1.5 px-3 py-1 rounded-full bg-violet-100 text-violet-800 text-xs font-medium animate-rise-in">
            <NotebookPen size={13} aria-hidden="true" className="shrink-0" />
            <span className="truncate">
                {notes.state === "on" ? "Notes are being taken" : `${notes.hasStarted ? "Notes wait" : "Waiting"} for ${listNames(names)} to agree`}
            </span>
        </p>
    );
};

/** The same where there is little room. */
export const NotesMark = () => {
    const { notes } = useCall();
    if (notes?.state !== "on") return null;
    return (
        <span title="Notes are being taken" className="shrink-0 text-violet-600 animate-pop-in">
            <NotebookPen size={14} role="img" aria-label="Notes are being taken" />
        </span>
    );
};

export default NotesSign;
