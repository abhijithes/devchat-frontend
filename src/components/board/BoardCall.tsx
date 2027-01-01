import { Mic, MicOff, PhoneOff, Volume2 } from "lucide-react";
import { useCall } from "../../contexts/CallContext";
import type { ChatsListType } from "../../types/chat";
import ChatCallButton from "../call/ChatCallButton";
import { NotesMark } from "../call-notes/NotesSign";
import { useCallStatus } from "../call/useCallStatus";

const BUTTON = "size-10 shrink-0 centered rounded-full transition-colors cursor-pointer";

/** The call in the bar above the board, so that people can talk while they draw. */
const BoardCall = ({ chat }: { chat: ChatsListType }) => {
    const { state, group, isMuted, isSoundBlocked, endCall, toggleMute, playSound } = useCall();
    const { title, status, isGood } = useCallStatus();

    if (state === "idle" || state === "ringing" || state === "ended") return <ChatCallButton chat={chat} />;

    return (
        <div role="region" aria-label={`Call with ${title}`} className="shrink-0 flex items-center gap-1.5">
            <span className={`hidden md:block max-w-40 truncate text-xs ${isGood ? "text-green-600" : "text-zinc-500"}`}>{status}</span>
            <NotesMark />
            {isSoundBlocked && (
                <button
                    type="button"
                    onClick={playSound}
                    aria-label="Press to hear the call"
                    title="Press to hear the call"
                    className={`${BUTTON} bg-amber-100 text-amber-800 hover:bg-amber-200`}
                >
                    <Volume2 size={18} />
                </button>
            )}
            <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
                title={isMuted ? "Unmute" : "Mute"}
                className={`${BUTTON} ${isMuted ? "bg-zinc-800 text-white hover:bg-zinc-700" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"}`}
            >
                {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            <button
                type="button"
                onClick={endCall}
                aria-label={group ? "Leave call" : "End call"}
                title={group ? "Leave" : "End"}
                className={`${BUTTON} bg-red-500 text-white hover:bg-red-600`}
            >
                <PhoneOff size={18} />
            </button>
        </div>
    );
};

export default BoardCall;
