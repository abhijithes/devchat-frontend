import { ArrowLeft, ChevronRight, Phone } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCall } from "../../contexts/CallContext";
import type { ChatsListType } from "../../types/chat";
import GroupCallBar from "../call/GroupCallBar";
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

const CALL_BUTTON =
    "size-10 shrink-0 centered rounded-full hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent";

const QUIET = "text-zinc-600 hover:text-zinc-900";

const useIsInCall = () => {
    const { state } = useCall();
    return state !== "idle" && state !== "ended";
};

/** Starts the call of the group, or joins the one that runs. */
const GroupCallButton = ({ chat }: { chat: ChatsListType }) => {
    const { groupCalls, joinGroupCall } = useCall();
    const isInCall = useIsInCall();
    const isRunning = groupCalls.some((call) => call.roomId === chat.roomId);
    const isAlone = chat.allMembers.length < 2;
    const label = isRunning ? "Join group call" : "Start group call";
    const reason = isAlone ? "Nobody else is in this group" : isInCall ? "A call is already in progress" : label;

    return (
        <button
            type="button"
            onClick={() => joinGroupCall(chat)}
            disabled={isInCall || isAlone}
            aria-label={label}
            title={reason}
            className={`${CALL_BUTTON} ${isRunning && !isInCall ? "text-green-600" : QUIET}`}
        >
            <Phone size={20} />
        </button>
    );
};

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
            <GroupCallButton chat={chat} />
        </div>
    );
};

const PrivateHeader = ({ chat, isOnline }: { chat: ChatsListType; isOnline: boolean }) => {
    const { startCall } = useCall();
    const isCallActive = useIsInCall();
    const callTitle = !isOnline
        ? "User is offline"
        : isCallActive
          ? "A call is already in progress"
          : "Start voice call";

    return (
        <div className=" flex  items-center gap-2  border-b border-zinc-300 py-3 ">
            <BackButton />
            <UserIcon user={chat.user} style="w-11 h-11" />
            <div className="flex flex-col gap-0">
                <div className="flex gap-2">
                    <h2 className="text-base font-medium">{chat.user.firstName}</h2>
                    <p className="text-base font-medium">{chat.user.lastName}</p>
                </div>
                <p className={`text-sm ${isOnline ? "text-green-600" : "text-gray-500"}`}>
                    {isOnline ? "online" : "offline"}
                </p>
            </div>
            <div className="ml-auto">
                <SearchInChatButton />
            </div>
            <button
                onClick={() => startCall(chat.user, chat.roomId)}
                disabled={!isOnline || isCallActive}
                aria-label="Start voice call"
                title={callTitle}
                className={`${CALL_BUTTON} ${QUIET} mr-2`}
            >
                <Phone size={20} />
            </button>
        </div>
    );
};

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
        </>
    );
};

export default ChatHeader;
