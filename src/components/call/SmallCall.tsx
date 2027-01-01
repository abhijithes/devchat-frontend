import { Mic, MicOff, PhoneOff } from "lucide-react";
import { useCall } from "../../contexts/CallContext";
import { NotesMark } from "../call-notes/NotesSign";
import Avatar from "../userIcon/Avatar";
import { useCallStatus } from "./useCallStatus";

const BUTTON = "relative size-10 shrink-0 centered rounded-full transition-colors cursor-pointer";

/** The running call as a bar, so that DevChat can be used beside it. Pressing it brings the large one back. */
const SmallCall = ({ onOpen }: { onOpen: () => void }) => {
    const { group, peer, isMuted, isSoundBlocked, endCall, toggleMute } = useCall();
    const { title, status, isGood } = useCallStatus();

    return (
        <div
            role="region"
            aria-label="Running call"
            className="fixed z-[5000] top-32 inset-x-3 md:top-auto md:inset-x-auto md:bottom-6 md:right-8 md:w-80 flex items-center gap-2.5 p-2 pl-2.5 bg-white border border-zinc-200 rounded-2xl shadow-xl animate-rise-in"
        >
            <Avatar name={group ?? peer?.firstName ?? "?"} picture={group ? undefined : peer?.profilePicture} style="w-10 h-10" />
            <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-zinc-900 truncate">{title}</p>
                <p className={`flex items-center gap-1.5 text-xs ${isGood ? "text-green-600" : "text-zinc-500"}`}>
                    <span className="truncate">{isSoundBlocked ? "Open it to hear the call" : status}</span>
                    <NotesMark />
                </p>
            </div>
            <button
                type="button"
                onClick={onOpen}
                aria-label="Make the call large"
                className="absolute inset-0 rounded-2xl cursor-pointer"
            />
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

export default SmallCall;
