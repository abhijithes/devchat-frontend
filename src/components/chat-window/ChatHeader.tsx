import { ArrowLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { ChatsListType } from "../../types/chat";
import BoardBar from "../board/BoardBar";
import BoardButton from "../board/BoardButton";
import ChatCallButton from "../call/ChatCallButton";
import GroupCallBar from "../call/GroupCallBar";
import { fullName } from "../../utils/fullName";
import { memberCount } from "../../utils/memberCount";
import { useGroupDetails } from "../group-details/useGroupDetails";
import { SearchInChatButton } from "../message-search/SearchButton";
import SearchSteps from "../message-search/SearchSteps";
import { useMessageSearch } from "../message-search/useMessageSearch";
import Avatar from "../userIcon/Avatar";
import UserIcon from "../userIcon/usericon";

const BackButton = () => {
    const navigate = useNavigate();
    return (
        <button
            onClick={() => navigate("/chat")}
            aria-label="Back to your chats"
            className="md:hidden p-1 ml-1 rounded-lg hover:bg-zinc-200 transition-colors"
        >
            <ArrowLeft size={24} />
        </button>
    );
};

// More pictures than this would push the name aside.
const MAX_PICTURES = 4;

/** Pressing it anywhere opens the group details. */
const GroupHeader = ({ chat }: { chat: ChatsListType }) => {
    const { view, open, goBack } = useGroupDetails();
    const hidden = chat.allMembers.length - MAX_PICTURES;

    return (
        <div className="flex items-center gap-1 border-b border-zinc-300 py-1 md:py-2">
            <BackButton />
            <div className="relative flex-1 min-w-0 flex items-center gap-3 px-2 py-1.5 rounded-xl hover:bg-zinc-200 transition-colors">
                <Avatar name={chat.name || "Group"} style="w-11 h-11 md:w-12 md:h-12" />
                <div className="flex-1 min-w-0">
                    <h2 className="truncate text-base md:text-lg font-medium">
                        <button
                            type="button"
                            title="Group details"
                            aria-expanded={view !== null}
                            onClick={() => (view === null ? open("members") : goBack())}
                            className="cursor-pointer before:absolute before:inset-0 before:rounded-xl"
                        >
                            {chat.name || "Group"}
                        </button>
                    </h2>
                    <p className="truncate text-sm text-gray-500">{memberCount(chat)}</p>
                </div>
                <div aria-hidden="true" className="hidden md:flex -space-x-2 pointer-events-none">
                    {chat.allMembers.slice(0, MAX_PICTURES).map((member) => (
                        <Avatar key={member._id} name={member.firstName} picture={member.profilePicture} style="w-8 h-8 text-sm" />
                    ))}
                    {hidden > 0 && (
                        <span className="relative w-8 h-8 centered rounded-full border-2 border-white bg-zinc-200 text-xs font-semibold text-zinc-700">
                            +{hidden}
                        </span>
                    )}
                </div>
                <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-zinc-400" />
            </div>
            <SearchInChatButton />
            <BoardButton />
            <ChatCallButton chat={chat} />
        </div>
    );
};

const PrivateHeader = ({ chat, isOnline }: { chat: ChatsListType; isOnline: boolean }) => (
    <div className="flex items-center gap-1 border-b border-zinc-300 py-3">
        <BackButton />
        <UserIcon user={chat.user} style="w-11 h-11" />
        <div className="flex-1 min-w-0 ml-1">
            <h2 className="truncate text-base font-medium">{fullName(chat.user)}</h2>
            <p className={`text-sm ${isOnline ? "text-green-600" : "text-gray-500"}`}>{isOnline ? "online" : "offline"}</p>
        </div>
        <SearchInChatButton />
        <BoardButton />
        <div className="mr-2">
            <ChatCallButton chat={chat} />
        </div>
    </div>
);

const ChatHeader = ({ chat, isOnline }: { chat: ChatsListType; isOnline: boolean }) => {
    const search = useMessageSearch();
    const isShowingResult = search.isOpen && !!search.hitId;

    return (
        <>
            {isShowingResult && <SearchSteps search={search} />}
            <div className={isShowingResult ? "hidden md:block" : ""}>
                {chat.type === "group" ? <GroupHeader chat={chat} /> : <PrivateHeader chat={chat} isOnline={isOnline} />}
            </div>
            {chat.type === "group" && <GroupCallBar chat={chat} />}
            <BoardBar chat={chat} />
        </>
    );
};

export default ChatHeader;
