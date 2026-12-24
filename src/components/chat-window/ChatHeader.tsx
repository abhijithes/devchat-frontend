import { ArrowLeft, Phone } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCall } from "../../contexts/CallContext";
import type { ChatsListType } from "../../types/chat";
import GroupIcon from "../userIcon/groupIcon";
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

const GroupHeader = ({ chat, isOnline }: { chat: ChatsListType; isOnline: boolean }) => (
    <div className="flex  items-center justify-between gap-2 md:gap-4  border-b border-zinc-300 py-2 md:py-3">
        <div className=" flex  items-center gap-2 md:gap-4  ">
            <BackButton />
            <GroupIcon groupName={chat.name ?? ""} style="w-11 h-11 md:w-12 md:h-12" />
            <div className="flex flex-col -gap-1">
                <div className="flex gap-0 md:gap-2">
                    <h2 className="text-base md:text-lg font-medium">{chat.name}</h2>
                </div>
                <p className={`text-sm md:text-sm ${isOnline ? "text-green-600" : "text-gray-500"}`}>
                    {isOnline ? "online" : "offline"}
                </p>
            </div>
        </div>
        <div className="flex gap-2">
            {chat.allMembers.map((member) => (
                <UserIcon user={member} key={member._id} style="w-7 h-7" />
            ))}
        </div>
    </div>
);

const PrivateHeader = ({ chat, isOnline }: { chat: ChatsListType; isOnline: boolean }) => {
    const { state, startCall } = useCall();
    const isCallActive = state !== "idle" && state !== "ended";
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
            <button
                onClick={() => startCall(chat.user, chat.roomId)}
                disabled={!isOnline || isCallActive}
                aria-label="Start voice call"
                title={callTitle}
                className="ml-auto mr-2 p-2 rounded-full text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
                <Phone size={20} />
            </button>
        </div>
    );
};

const ChatHeader = ({ chat, isOnline }: { chat: ChatsListType; isOnline: boolean }) =>
    chat.type === "group" ? (
        <GroupHeader chat={chat} isOnline={isOnline} />
    ) : (
        <PrivateHeader chat={chat} isOnline={isOnline} />
    );

export default ChatHeader;
