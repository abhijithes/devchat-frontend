import { Mic, MicOff, Minimize2, Phone, PhoneOff, Presentation, User, Users, Volume2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCall } from "../../contexts/CallContext";
import NotesButton from "../call-notes/NotesButton";
import NotesSign from "../call-notes/NotesSign";
import { LATEST_BOARD } from "../chat-window/useChatPanels";
import Avatar from "../userIcon/Avatar";
import CallButton from "./CallButton";
import PeopleInCall from "./PeopleInCall";
import { useCallStatus } from "./useCallStatus";

const Picture = () => {
    const { group, peer } = useCall();
    const name = group ?? peer?.firstName;
    if (name) {
        return <Avatar name={name} picture={group ? undefined : peer?.profilePicture} style="w-24 h-24 text-3xl" />;
    }
    return <div className="w-24 h-24 rounded-full bg-zinc-200 text-zinc-500 centered">{group ? <Users size={40} /> : <User size={40} />}</div>;
};

/** The call in front of everything else. */
const CallScreen = ({ onMinimize }: { onMinimize: () => void }) => {
    const { state, roomId, group, isIncoming, isMuted, isSoundBlocked, acceptCall, rejectCall, endCall, toggleMute, playSound } = useCall();
    const { title, status, isGood } = useCallStatus();
    const navigate = useNavigate();

    const openBoard = () => {
        onMinimize();
        navigate(`/chat/${roomId}?board=${LATEST_BOARD}`, { state: { openedHere: true } });
    };

    const isRinging = state === "ringing" && isIncoming;
    const isRunning = state === "calling" || state === "connecting" || state === "active";
    const showPeople = !!group && state === "active";

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={group ? `Group call in ${title}` : `Call with ${title}`}
            className="fixed inset-0 z-[5000] flex items-center justify-center bg-overlay/60 backdrop-blur-sm p-4"
        >
            <div
                className={`relative w-full bg-white rounded-2xl shadow-2xl border border-zinc-200 px-6 sm:px-8 py-9 flex flex-col items-center gap-6 ${
                    showPeople ? "max-w-md" : "max-w-sm"
                }`}
            >
                {isRunning && (
                    <button
                        type="button"
                        onClick={onMinimize}
                        aria-label="Make the call small"
                        title="Go on using DevChat"
                        className="absolute top-3 right-3 size-10 centered rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors cursor-pointer"
                    >
                        <Minimize2 size={18} />
                    </button>
                )}

                {!showPeople && <Picture />}

                <div className="text-center w-full">
                    <h2 className="text-xl font-semibold text-zinc-900 truncate px-8">{title}</h2>
                    <p role="status" className={`text-sm mt-1 ${isGood ? "text-green-600" : "text-zinc-500"}`}>
                        {status}
                    </p>
                    <NotesSign />
                </div>

                {showPeople && <PeopleInCall />}

                {isSoundBlocked && (
                    <button
                        type="button"
                        onClick={playSound}
                        className="flex items-center gap-2 px-4 min-h-10 rounded-full bg-amber-100 text-amber-800 text-sm font-medium hover:bg-amber-200 transition-colors cursor-pointer"
                    >
                        <Volume2 size={16} /> Press to hear the call
                    </button>
                )}

                {isRinging && (
                    <div className="flex items-center gap-10 mt-1">
                        <CallButton name="Decline call" label="Decline" tone="red" onClick={rejectCall}>
                            <PhoneOff size={24} />
                        </CallButton>
                        <CallButton name={group ? "Join call" : "Accept call"} label={group ? "Join" : "Accept"} tone="green" onClick={acceptCall}>
                            <Phone size={24} />
                        </CallButton>
                    </div>
                )}

                {isRunning && (
                    <div className="flex items-start justify-center gap-3 sm:gap-6 mt-1">
                        <CallButton
                            name={isMuted ? "Unmute microphone" : "Mute microphone"}
                            label={isMuted ? "Unmute" : "Mute"}
                            tone={isMuted ? "dark" : "plain"}
                            onClick={toggleMute}
                        >
                            {isMuted ? <MicOff size={22} /> : <Mic size={22} />}
                        </CallButton>
                        <CallButton name="Open the whiteboard" label="Whiteboard" tone="plain" onClick={openBoard}>
                            <Presentation size={22} />
                        </CallButton>
                        <NotesButton />
                        <CallButton name={group ? "Leave call" : "End call"} label={group ? "Leave" : "End"} tone="red" onClick={endCall}>
                            <PhoneOff size={24} />
                        </CallButton>
                    </div>
                )}

                {state === "ended" && (
                    <button
                        type="button"
                        onClick={endCall}
                        className="mt-1 px-7 min-h-10 rounded-full bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                        Close
                    </button>
                )}
            </div>
        </div>
    );
};

export default CallScreen;
