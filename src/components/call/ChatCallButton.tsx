import { Phone } from "lucide-react";
import { useCall } from "../../contexts/CallContext";
import type { ChatsListType } from "../../types/chat";

const BUTTON =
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
            className={`${BUTTON} ${isRunning && !isInCall ? "text-green-600" : QUIET}`}
        >
            <Phone size={20} />
        </button>
    );
};

const PrivateCallButton = ({ chat }: { chat: ChatsListType }) => {
    const { startCall } = useCall();
    const isInCall = useIsInCall();

    return (
        <button
            type="button"
            onClick={() => startCall(chat.user, chat.roomId)}
            disabled={isInCall}
            aria-label="Start voice call"
            title={isInCall ? "A call is already in progress" : "Start voice call"}
            className={`${BUTTON} ${QUIET}`}
        >
            <Phone size={20} />
        </button>
    );
};

/** Calls the people in this chat. */
const ChatCallButton = ({ chat }: { chat: ChatsListType }) =>
    chat.type === "group" ? <GroupCallButton chat={chat} /> : <PrivateCallButton chat={chat} />;

export default ChatCallButton;
