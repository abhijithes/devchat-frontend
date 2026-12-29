import type { ChatsListType } from "../../types/chat";
import { withShortLinks } from "../github-cards/githubLink";
import Avatar from "../userIcon/Avatar";
import MentionBadge from "./MentionBadge";

interface ChatRowProps {
    chat: ChatsListType;
    isOnline: boolean;
    /** This chat is the open one. */
    isOpen: boolean;
    onOpen: () => void;
}

const nameOf = (chat: ChatsListType) =>
    chat.type === "private" ? `${chat.user.firstName} ${chat.user.lastName || ""}` : chat.name || "Group";

const lastWordsOf = ({ lastMessage }: ChatsListType) => (lastMessage?.text && withShortLinks(lastMessage.text)) || "No messages yet";

// The number goes when the chat is opened, and this with it.
const isMentioned = (chat: ChatsListType) => chat.hasUnread && !!chat.unreadMention;
const MENTIONED = "You were mentioned";

/** The picture, with the number of unread messages and a dot for someone who is online. */
const ChatAvatar = ({ chat, isOnline, style }: { chat: ChatsListType; isOnline: boolean; style: string }) => {
    const isPrivate = chat.type === "private";
    return (
        <>
            {chat.hasUnread && (
                <div className="w-5 h-5 text-black bg-green-400 border-2 border-white rounded-full centered absolute right-0 -top-1 z-30">
                    <span className="text-xs">
                        {chat.unreadCount < 10 ? (
                            chat.unreadCount
                        ) : (
                            <span className="text-[9.5px] relative block">10+</span>
                        )}
                    </span>
                </div>
            )}
            {isOnline && chat.type !== "group" && (
                <div className="w-2 h-2 bg-green-500 absolute bottom-0 left-0 z-5 rounded-full" />
            )}
            <Avatar
                name={isPrivate ? chat.user.firstName : chat.name}
                picture={isPrivate ? chat.user.profilePicture : undefined}
                style={`${style} ${isPrivate && isOnline ? "ring-green-400 ring-2" : ""}`}
            />
        </>
    );
};

/** A chat in the list on phones. */
export const MobileChatRow = ({ chat, isOnline, isOpen, onOpen }: ChatRowProps) => (
    <button
        type="button"
        onClick={onOpen}
        className={`w-full text-left flex items-center gap-3 cursor-pointer px-4 py-2 transition-colors hover:bg-zinc-100 ${
            isOpen ? "bg-zinc-100" : ""
        }`}
    >
        <div className="relative shrink-0">
            <ChatAvatar chat={chat} isOnline={isOnline} style="w-14 h-14" />
        </div>
        <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
                <p className={`text-base font-medium truncate ${chat.hasUnread ? "font-bold" : ""}`}>{nameOf(chat)}</p>
                {chat.lastMessageTime && (
                    <span className="text-[12px] text-zinc-400 shrink-0 ml-2">{chat.lastMessageTime}</span>
                )}
            </div>
            <p className={`text-[13px] truncate ${chat.hasUnread ? "text-zinc-800 font-medium" : "text-zinc-500"}`}>
                {lastWordsOf(chat)}
            </p>
        </div>
        {isMentioned(chat) && <MentionBadge label={MENTIONED} />}
    </button>
);

/** A chat in the list on desktop, with its name. */
export const ExpandedChatRow = ({ chat, isOnline, isOpen, onOpen }: ChatRowProps) => (
    <button
        type="button"
        onClick={onOpen}
        className={`w-full text-left flex items-center gap-3 cursor-pointer rounded-lg p-2 transition-colors hover:bg-zinc-200 ${
            isOpen ? "bg-zinc-200" : ""
        }`}
    >
        <div className="relative shrink-0">
            <ChatAvatar chat={chat} isOnline={isOnline} style="w-11 h-11" />
        </div>
        <div className="flex-1 min-w-0 overflow-hidden">
            <p className="text-sm font-medium truncate">{nameOf(chat)}</p>
            <p className="text-xs text-zinc-500 truncate">{lastWordsOf(chat)}</p>
        </div>
        {isMentioned(chat) && <MentionBadge label={MENTIONED} />}
    </button>
);

/** A chat in the narrow list on desktop: only the picture. */
export const CollapsedChatRow = ({ chat, isOnline, isOpen, onOpen }: ChatRowProps) => (
    <button
        type="button"
        onClick={onOpen}
        title={nameOf(chat)}
        aria-label={isMentioned(chat) ? `${nameOf(chat)}. ${MENTIONED}` : nameOf(chat)}
        className="w-max h-max mb-4 ml-5 p-[0.10px] flex justify-center shadow-xl rounded-full relative cursor-pointer"
    >
        <ChatAvatar
            chat={chat}
            isOnline={isOnline}
            style={`w-14 h-14 ${isOpen ? "ring-2 ring-zinc-400" : ""} active:ring-2 active:ring-violet-500 active:scale-95`}
        />
        {isMentioned(chat) && (
            <MentionBadge className="absolute -right-1 bottom-0 z-30 size-5.5 text-xs border-2 border-white" />
        )}
    </button>
);
