import { ChevronRight, MessageSquare } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import type { TaskSource } from "../../types/task";
import { formatSentAt } from "../../utils/date";
import { fullName } from "../../utils/fullName";
import { messageLink } from "../chat-window/useJumpToMessage";
import Avatar from "../userIcon/Avatar";

const Heading = ({ children }: { children: string }) => (
    <span className="flex items-center gap-2 text-sm font-medium">
        <MessageSquare size={18} className="shrink-0" />
        {children}
    </span>
);

/** Where a task comes from, with the way back to the message for people in that chat. */
const TaskSourceCard = ({ source }: { source: TaskSource }) => {
    const { pathname } = useLocation();

    if (source.isDeleted || !source.canOpen) {
        return (
            <div className="mt-5 px-4 py-3.5 rounded-xl bg-zinc-100 text-zinc-700">
                <Heading>{source.isDeleted ? "The chat message was deleted" : "Created from a chat message"}</Heading>
                <p className="mt-1 pl-6.5 text-sm text-zinc-600">
                    {source.isDeleted ? "The task keeps its own copy of the words." : "Only people in that chat can open it."}
                </p>
            </div>
        );
    }

    const { roomId, messageId, sender, sentAt, chatName = "Private chat" } = source;
    return (
        <Link
            to={messageLink(roomId, messageId)}
            // From the same chat, going back leads to it and not to this task again.
            replace={pathname === `/chat/${roomId}`}
            className="block mt-5 px-4 py-3.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 transition-colors"
        >
            <Heading>Created from a chat message</Heading>
            <span className="mt-3 flex items-center gap-3 text-black">
                <Avatar name={sender?.firstName} picture={sender?.profilePicture} style="size-9" />
                <span className="min-w-0">
                    {sender && <span className="block truncate text-[15px] font-medium">{fullName(sender)}</span>}
                    <span className="block truncate text-[13px] text-zinc-600">
                        {chatName}, {formatSentAt(sentAt)}
                    </span>
                </span>
            </span>
            <span className="mt-3 flex items-center gap-1 text-[15px] font-semibold">
                Open in chat
                <ChevronRight size={18} />
            </span>
        </Link>
    );
};

export default TaskSourceCard;
