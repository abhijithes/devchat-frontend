import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import type { BaseUserInfo } from "../constant/types";
import { createCallLog, getIceServers } from "../services/call-service";
import { getUserPublicInfo } from "../utils/token";
import { CallConnection } from "./call/connection";
import { describeMicrophoneError, requestMicrophone, stopStream } from "./call/microphone";
import type {
    Call,
    CallInvite,
    CallKind,
    CallOutcome,
    CallPeer,
    CallSignal,
    CallState,
    IceSignal,
    SavedCall,
    SdpSignal,
} from "./call/types";
import { useUsersInChat } from "./chatListContext";
import { useSocket } from "./SocketBaseContext";

/** What the call screen shows. It stays after the call, to say who it was with and how it ended. */
interface CallView {
    state: CallState;
    peer: CallPeer | null;
    isIncoming: boolean;
    isMuted: boolean;
    /** The connection was lost for a moment, and the call waits for it to come back. */
    isReconnecting: boolean;
    error: string | null;
}

interface CallContextType extends CallView {
    startCall: (user: BaseUserInfo, roomId: string, kind?: CallKind) => Promise<void>;
    acceptCall: () => Promise<void>;
    rejectCall: () => void;
    endCall: () => void;
    toggleMute: () => void;
    /** The last call, once it is saved, so that an open chat can show it. */
    latestCallLog: SavedCall | null;
}

const CallContext = createContext<CallContextType | undefined>(undefined);

const NO_CALL: CallView = {
    state: "idle",
    peer: null,
    isIncoming: false,
    isMuted: false,
    isReconnecting: false,
    error: null,
};

// How long a call waits for a lost connection. Browsers often recover by themselves.
const RECONNECT_MS = 10_000;

const createCallId = (): string =>
    crypto.randomUUID?.() ?? `call-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const CallProvider = ({ children }: { children: ReactNode }) => {
    const { socket } = useSocket();
    const { usersInChat } = useUsersInChat();

    const [view, setView] = useState<CallView>(NO_CALL);
    const [latestCallLog, setLatestCallLog] = useState<SavedCall | null>(null);

    // What the socket and the connection report goes to handlers that outlive a render, so they read
    // the call from here. There is one from the first ring until it ends.
    const callRef = useRef<Call | null>(null);
    const stateRef = useRef<CallState>("idle");
    const reconnectTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const audioRef = useRef<HTMLAudioElement>(null);

    const chatsRef = useRef(usersInChat);
    useEffect(() => {
        chatsRef.current = usersInChat;
    }, [usersInChat]);

    const show = useCallback((change: Partial<CallView>) => {
        if (change.state) stateRef.current = change.state;
        setView((prev) => ({ ...prev, ...change }));
    }, []);

    const begin = useCallback(
        (call: Omit<Call, "startedAt">, state: CallState) => {
            callRef.current = { ...call, startedAt: new Date() };
            show({ ...NO_CALL, state, peer: call.peer, isIncoming: call.isIncoming });
            return callRef.current;
        },
        [show],
    );

    /** Lets go of the microphone and the connection. Safe to call when there is no call. */
    const release = useCallback(() => {
        const call = callRef.current;
        callRef.current = null;
        clearTimeout(reconnectTimer.current);
        call?.connection?.close();
        stopStream(call?.microphone);
        if (audioRef.current) audioRef.current.srcObject = null;
    }, []);
    useEffect(() => release, [release]);

    /** Saves the call to the history. Both sides do, in case one is gone, and the server keeps the first report. */
    const saveCallLog = useCallback(async (call: Call, { status, endedBy }: CallOutcome) => {
        const myId = getUserPublicInfo()?.id;
        if (!myId) return;

        const { roomId, kind, isIncoming, startedAt, connectedAt } = call;
        const endedAt = new Date();
        try {
            const saved = await createCallLog({
                roomId,
                callId: call.id,
                kind,
                callerId: isIncoming ? call.peer._id : myId,
                peerId: isIncoming ? myId : call.peer._id,
                direction: isIncoming ? "incoming" : "outgoing",
                status: connectedAt ? "connected" : status,
                durationSec: connectedAt && Math.round((endedAt.getTime() - connectedAt.getTime()) / 1000),
                startedAt,
                endedAt,
                endedBy,
            });
            setLatestCallLog(saved);
        } catch (err) {
            console.error("[CallLog] Failed to persist call log:", err);
        }
    }, []);

    const tellPeer = useCallback(
        (call: Call, event: string, data?: object) =>
            socket.emit(event, { toUserId: call.peer._id, callId: call.id, ...data }),
        [socket],
    );

    /** Ends this call, tells the other side when they don't know yet, and saves it when it has an outcome. */
    const finish = useCallback(
        (
            call: Call,
            message: string | null,
            notify?: "call:end" | "call:cancel" | "call:reject",
            outcome?: CallOutcome,
        ) => {
            // It ended in the meantime.
            if (callRef.current !== call) return;

            if (outcome) saveCallLog(call, outcome);
            release();
            if (notify) tellPeer(call, notify);
            show({ state: "ended", isMuted: false, isReconnecting: false, error: message });
        },
        [release, saveCallLog, show, tellPeer],
    );

    /** Closes the call screen without a word: for the finished call, or one that another tab took. */
    const dismiss = useCallback(() => {
        release();
        show(NO_CALL);
    }, [release, show]);

    /**
     * Gets the microphone and prepares the connection. False when that failed,
     * or when the call ended while the browser asked for permission.
     */
    const connect = useCallback(
        async (call: Call, notifyOnError?: "call:reject"): Promise<boolean> => {
            // Loaded while the permission prompt is up
            const loadingServers = getIceServers();

            let microphone: MediaStream;
            try {
                microphone = await requestMicrophone(call.kind);
            } catch (err) {
                finish(call, describeMicrophoneError(err), notifyOnError);
                return false;
            }

            const iceServers = await loadingServers;
            // Ended meanwhile, or the button was pressed twice
            if (callRef.current !== call || call.connection) {
                stopStream(microphone);
                return false;
            }

            const lost = (message: string) =>
                finish(call, message, "call:end", { status: "error", endedBy: "system" });

            call.microphone = microphone;
            call.connection = new CallConnection(iceServers, microphone, {
                onCandidate: (candidate) => tellPeer(call, "webrtc:ice", { candidate }),
                onRemoteStream: (stream) => {
                    if (!audioRef.current) return;
                    audioRef.current.srcObject = stream;
                    // Can be blocked until the first click on the page.
                    audioRef.current.play().catch(() => {});
                },
                onStateChange: (state) => {
                    if (state === "connected") {
                        clearTimeout(reconnectTimer.current);
                        call.connectedAt ??= new Date();
                        show({ state: "active", isReconnecting: false });
                    } else if (state === "failed") {
                        lost("Connection failed. Please try again.");
                    } else if (state === "disconnected") {
                        show({ isReconnecting: true });
                        clearTimeout(reconnectTimer.current);
                        reconnectTimer.current = setTimeout(
                            () => lost("Connection lost. The call has ended."),
                            RECONNECT_MS,
                        );
                    }
                },
            });
            return true;
        },
        [finish, show, tellPeer],
    );

    const startCall = useCallback(
        async (user: BaseUserInfo, roomId: string, kind: CallKind = "audio") => {
            if (callRef.current) return;

            const call = begin({ id: createCallId(), roomId, peer: user, kind, isIncoming: false }, "calling");
            if (await connect(call)) tellPeer(call, "call:invite", { roomId, kind });
        },
        [begin, connect, tellPeer],
    );

    const acceptCall = useCallback(async () => {
        const call = callRef.current;
        if (!call || stateRef.current !== "ringing") return;

        // Without a microphone, the caller hears it instead of waiting on.
        if (!(await connect(call, "call:reject"))) return;

        // The caller sends the offer once it sees this.
        show({ state: "connecting" });
        tellPeer(call, "call:accept");
    }, [connect, show, tellPeer]);

    const rejectCall = useCallback(() => {
        const call = callRef.current;
        if (!call || stateRef.current !== "ringing") return;
        finish(call, null, "call:reject", { status: "declined", endedBy: "self" });
    }, [finish]);

    const endCall = useCallback(() => {
        const call = callRef.current;
        if (!call) {
            // The button closes the screen of a finished call.
            dismiss();
        } else if (stateRef.current === "ringing") {
            rejectCall();
        } else if (stateRef.current === "calling") {
            finish(call, null, "call:cancel", { status: "cancelled", endedBy: "self" });
        } else {
            finish(call, null, "call:end", { status: "ended-while-connecting", endedBy: "self" });
        }
    }, [finish, dismiss, rejectCall]);

    const toggleMute = useCallback(() => {
        const track = callRef.current?.microphone?.getAudioTracks()[0];
        if (!track) return;

        track.enabled = !track.enabled;
        show({ isMuted: !track.enabled });
    }, [show]);

    useEffect(() => {
        /** The running call, if the signal is about that one. */
        const currentCall = ({ callId }: CallSignal) =>
            callId && callRef.current?.id === callId ? callRef.current : null;

        const onInvite = ({ from, roomId, callId, kind }: CallInvite) => {
            if (!from || !roomId || !callId) return;
            if (callRef.current) {
                // Already on a call
                socket.emit("call:reject", { toUserId: from, callId });
                return;
            }

            const chat = chatsRef.current.find((item) => item.roomId === roomId);
            const peer = [...(chat?.allMembers ?? []), chat?.user].find((member) => member?._id === from);
            begin(
                {
                    id: callId,
                    roomId,
                    peer: peer ?? { _id: from },
                    kind: kind === "video" ? "video" : "audio",
                    isIncoming: true,
                },
                "ringing",
            );
        };

        const onAccept = async (signal: CallSignal) => {
            const call = currentCall(signal);
            if (!call?.connection || stateRef.current !== "calling") return;

            show({ state: "connecting" });
            try {
                const sdp = await call.connection.createOffer();
                if (callRef.current === call) tellPeer(call, "webrtc:offer", { sdp });
            } catch (err) {
                console.error("Failed to create the call offer", err);
                finish(call, "Could not start the call.", "call:end");
            }
        };

        const onOffer = async (signal: SdpSignal) => {
            const call = currentCall(signal);
            if (!call?.connection || !signal.sdp) return;
            if (stateRef.current !== "connecting" && stateRef.current !== "active") return;

            try {
                const sdp = await call.connection.answer(signal.sdp);
                if (callRef.current === call) tellPeer(call, "webrtc:answer", { sdp });
            } catch (err) {
                console.error("Failed to answer the call", err);
                finish(call, "Could not establish the call.", "call:end");
            }
        };

        const onAnswer = async (signal: SdpSignal) => {
            const call = currentCall(signal);
            if (!call?.connection || !signal.sdp) return;

            try {
                await call.connection.setRemoteDescription(signal.sdp);
            } catch (err) {
                console.error("Failed to use the answer to the call", err);
                finish(call, "Could not establish the call.", "call:end");
            }
        };

        const onIce = (signal: IceSignal) => {
            if (signal.candidate) currentCall(signal)?.connection?.addCandidate(signal.candidate);
        };

        // The other side, or the server, ended this call.
        const endedWith = (message: string, outcome: CallOutcome) => (signal: CallSignal) => {
            const call = currentCall(signal);
            if (call) finish(call, message, undefined, outcome);
        };

        // Answered or declined in another tab, which also saves the call.
        const onHandled = (signal: CallSignal) => {
            if (currentCall(signal) && stateRef.current === "ringing") dismiss();
        };

        // Closing the page hangs up. Otherwise the other side would wait for a reconnect.
        const onPageHide = () => {
            const call = callRef.current;
            if (call && stateRef.current !== "ringing") {
                tellPeer(call, stateRef.current === "calling" ? "call:cancel" : "call:end");
            }
        };

        const listeners = {
            "call:invite": onInvite,
            "call:accept": onAccept,
            "call:reject": endedWith("Call declined.", { status: "declined", endedBy: "peer" }),
            "call:cancel": endedWith("Call cancelled.", { status: "cancelled", endedBy: "peer" }),
            "call:end": endedWith("Call ended.", { status: "ended-while-connecting", endedBy: "peer" }),
            "call:busy": endedWith("They are already on another call.", { status: "declined", endedBy: "peer" }),
            "call:unavailable": endedWith("They are offline right now.", { status: "missed", endedBy: "timeout" }),
            "call:missed": endedWith("No answer — the call was missed.", { status: "missed", endedBy: "timeout" }),
            "call:handled": onHandled,
            "webrtc:offer": onOffer,
            "webrtc:answer": onAnswer,
            "webrtc:ice": onIce,
        };
        Object.entries(listeners).forEach(([event, listener]) => socket.on(event, listener));
        window.addEventListener("pagehide", onPageHide);

        return () => {
            Object.entries(listeners).forEach(([event, listener]) => socket.off(event, listener));
            window.removeEventListener("pagehide", onPageHide);
        };
    }, [socket, begin, show, finish, dismiss, tellPeer]);

    const value = useMemo<CallContextType>(
        () => ({ ...view, startCall, acceptCall, rejectCall, endCall, toggleMute, latestCallLog }),
        [view, startCall, acceptCall, rejectCall, endCall, toggleMute, latestCallLog],
    );

    return (
        <CallContext.Provider value={value}>
            {children}
            <audio ref={audioRef} autoPlay className="hidden" />
        </CallContext.Provider>
    );
};

const useCall = () => {
    const ctx = useContext(CallContext);
    if (!ctx) throw new Error("useCall must be used within CallProvider");
    return ctx;
};

export { CallProvider, useCall };
