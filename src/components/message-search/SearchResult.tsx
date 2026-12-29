import { useEffect, useRef } from "react";
import type { ChatsListType, FoundMessage } from "../../types/chat";
import { fullName } from "../../utils/fullName";
import { getMyId } from "../../utils/token";
import Avatar from "../userIcon/Avatar";
import Highlighted from "./Highlighted";

interface SearchResultProps {
    message: FoundMessage;
    words: string;
    /** Its chat, when several are searched. Then the chat stands on top, and the sender beside the words. */
    chat?: ChatsListType;
    /** This one is open in the chat. */
    isOpen: boolean;
    onOpen: () => void;
}

const DAY_MS = 86_400_000;

/** The time today, the weekday this week, and the date before that */
const whenOf = (date: string | Date) => {
    const sent = new Date(date);
    const midnight = new Date().setHours(0, 0, 0, 0);
    if (sent.getTime() >= midnight) return sent.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (sent.getTime() >= midnight - DAY_MS) return "Yesterday";
    if (sent.getTime() >= midnight - 6 * DAY_MS) return sent.toLocaleDateString([], { weekday: "long" });
    const isThisYear = sent.getFullYear() === new Date().getFullYear();
    return sent.toLocaleDateString([], { day: "numeric", month: "short", ...(!isThisYear && { year: "numeric" }) });
};

const SearchResult = ({ message, words, chat, isOpen, onOpen }: SearchResultProps) => {
    const ref = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (isOpen) ref.current?.scrollIntoView({ block: "nearest" });
    }, [isOpen]);

    const { senderId: sender, file } = message;
    const isMine = sender?._id === getMyId();
    const senderName = isMine ? "You" : sender ? fullName(sender) : "Someone";
    const isPrivate = chat?.type === "private";
    const title = !chat ? senderName : isPrivate ? fullName(chat.user) : chat.name || "Group";
    const picture = !chat ? sender?.profilePicture : isPrivate ? chat.user.profilePicture : undefined;
    // Only the name of its file matches.
    const found = message.text || (message.messageType === "voice" ? "Voice message" : file?.originalName) || "File";

    return (
        <button
            ref={ref}
            type="button"
            aria-current={isOpen || undefined}
            onClick={onOpen}
            className={`w-full p-2.5 flex gap-3 rounded-xl text-left transition-colors cursor-pointer ${
                isOpen ? "bg-violet-50" : "hover:bg-zinc-100"
            }`}
        >
            <Avatar name={chat ? (isPrivate ? chat.user.firstName : title) : sender?.firstName ?? "?"} picture={picture} style="size-10" />
            <span className="flex-1 min-w-0">
                <span className="flex items-baseline gap-2">
                    <span className="flex-1 min-w-0 truncate text-[15px] font-medium">{title}</span>
                    <span className={`shrink-0 text-xs ${isOpen ? "text-zinc-600" : "text-zinc-500"}`}>{whenOf(message.createdAt)}</span>
                </span>
                <span
                    className={`mt-0.5 line-clamp-2 break-words text-zinc-600 ${
                        message.messageType === "code" ? "font-mono text-[13px] leading-5" : "text-sm"
                    }`}
                >
                    {chat && !isPrivate && `${isMine ? "You" : sender?.firstName ?? "Someone"}: `}
                    <Highlighted text={found} words={words} />
                </span>
            </span>
        </button>
    );
};

export default SearchResult;
