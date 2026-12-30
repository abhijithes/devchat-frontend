import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import type { BaseUserInfo } from "../../constant/types";
import { createCallLog, getCallSound, getIceServers } from "../../services/call-service";
import type { ChatsListType } from "../../types/chat";
import { errorMessage } from "../../utils/error-message";
import { getUserPublicInfo } from "../../utils/token";
import { DirectSound } from "./directSound";
import { CallProblem, joinSound } from "./sound";
import type { Call, CallInvite, CallKind, CallOutcome, CallSignal, IceSignal, SavedCall, SdpSignal } from "./types";
import type { RunningCall } from "./useRunningCall";

// Longer than the server lets it ring, for when its answer gets lost
const ANSWER_MS = 55_000;
// From accepting until both hear each other
const CONNECT_MS = 25_000;

const createCallId = (): string =>
    crypto.randomUUID?.() ?? `call-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const REFUSED: Record<string, string> = {
    "too-soon": "Please wait a moment before you call again.",
    "not-allowed": "You can't call this person from here.",
};

/** Asks once more after a moment, because this is one short request on a connection that may be weak. */
const loadSound = async (callId: string) => {
    try {
        return await getCallSound(callId);
    } catch {
        await new Promise((resolve) => setTimeout(resolve, 1_000));
        return getCallSound(callId);
    }
};

/** A call between two people. The server passes the signals on, and both apps save how it went. */
export const usePrivateCall = (running: RunningCall, socket: Socket, chats: { current: ChatsListType[] }) => {
    const [latestCallLog, setLatestCallLog] = useState<SavedCall | null>(null);
    const iceServers = useRef<RTCIceServer[]>([]);

    /** Saves the call to the history. Both sides do, in case one is gone, and the server keeps the first report. */
    const saveCallLog = useCallback(async (call: Call, { status, endedBy }: CallOutcome) => {
        const myId = getUserPublicInfo()?.id;
        if (!myId || !call.peer) return;

        const { roomId, kind, isIncoming, startedAt, connectedAt, peer } = call;
        const endedAt = new Date();
        try {
            const saved = await createCallLog({
                roomId,
                callId: call.id,
                kind,
                callerId: isIncoming ? peer._id : myId,
                peerId: isIncoming ? myId : peer._id,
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
            socket.emit(event, { toUserId: call.peer?._id, callId: call.id, ...data }),
        [socket],
    );

    /** Ends this call, tells the other side when they don't know yet, and saves it when it has an outcome. */
    const end = useCallback(
        (
            call: Call,
            message: string | null,
            { tell, outcome, isProblem }: { tell?: string; outcome?: CallOutcome; isProblem?: boolean } = {},
        ) => {
            // It ended in the meantime.
            if (!running.isCurrent(call)) return;
            if (outcome) saveCallLog(call, outcome);
            running.finish(message, isProblem);
            if (tell) tellPeer(call, tell);
        },
        [running, saveCallLog, tellPeer],
    );

    const lose = useCallback(
        (call: Call, message: string, wasClosed = false) =>
            end(call, message, { tell: "call:end", outcome: { status: "error", endedBy: "system" }, isProblem: !wasClosed }),
        [end],
    );

    /** False when there is no microphone, or when the call ended while the browser asked for permission. */
    const prepare = useCallback(
        async (call: Call, tell?: string) => {
            // Loaded while the permission prompt is up. Needed only when the sound goes directly.
            const loadingServers = getIceServers();
            const problem = await running.openMicrophone(call);
            if (problem) {
                end(call, problem, { tell, isProblem: true });
                return false;
            }
            iceServers.current = await loadingServers;
            return running.isCurrent(call);
        },
        [running, end],
    );

    /** The direct way. The side that called sends the offer. */
    const connectDirectly = useCallback(
        (call: Call): DirectSound | null => {
            if (!running.isCurrent(call) || !call.microphone || !call.peer) return null;
            if (call.sound) return call.sound instanceof DirectSound ? call.sound : null;

            const sound = new DirectSound({
                peerId: call.peer._id,
                iceServers: iceServers.current,
                microphone: call.microphone,
                events: running.soundEvents(call, (message, wasClosed) => lose(call, message, wasClosed)),
                onCandidate: (candidate) => tellPeer(call, "webrtc:ice", { candidate }),
                sendOffer: call.isIncoming ? undefined : (sdp) => running.isCurrent(call) && tellPeer(call, "webrtc:offer", { sdp }),
            });
            call.sound = sound;
            sound.setMuted(!!call.isMuted);
            return sound;
        },
        [running, lose, tellPeer],
    );

    /** Both sides do this once the call was accepted. The server says how the sound travels. */
    const connect = useCallback(
        async (call: Call) => {
            running.show({ state: "connecting" });
            running.wait(CONNECT_MS, () =>
                lose(
                    call,
                    call.sound instanceof DirectSound
                        ? "Could not connect. One of your two networks doesn't allow direct calls."
                        : "Could not connect. Please try again.",
                ),
            );

            try {
                const access = await loadSound(call.id);
                if (!running.isCurrent(call) || !call.microphone) return;

                if (!access) {
                    await connectDirectly(call)?.offer();
                    return;
                }
                const events = running.soundEvents(call, (message, wasClosed) => lose(call, message, wasClosed));
                const sound = await joinSound(access, call.microphone, events);
                // They hung up while it was connecting.
                if (!running.isCurrent(call)) return sound.close();
                call.sound = sound;
                sound.setMuted(!!call.isMuted);
            } catch (err) {
                console.error("Could not connect the call", err);
                lose(call, err instanceof CallProblem ? err.message : errorMessage(err, "Could not start the call. Please try again."));
            }
        },
        [running, lose, connectDirectly],
    );

    const start = useCallback(
        async (user: BaseUserInfo, roomId: string, kind: CallKind = "audio") => {
            if (running.current()) return;

            const call = running.begin({ id: createCallId(), roomId, peer: user, kind, isIncoming: false }, "calling");
            if (!(await prepare(call))) return;
            if (socket.connected === false) {
                return end(call, "You are offline right now. Please check your connection.", { isProblem: true });
            }
            call.isPlaced = true;
            tellPeer(call, "call:invite", { roomId, kind, canAttach: true });
            running.wait(ANSWER_MS, () =>
                end(call, "No answer.", { tell: "call:cancel", outcome: { status: "missed", endedBy: "timeout" } }),
            );
        },
        [running, prepare, end, tellPeer, socket],
    );

    const accept = useCallback(
        async (call: Call) => {
            // Without a microphone, the caller hears it instead of waiting on.
            if (!(await prepare(call, "call:reject")) || running.state() !== "ringing") return;

            running.show({ state: "connecting" });
            running.wait(CONNECT_MS, () => lose(call, "Could not connect. Please try again."));
            // The server's answer to this starts the sound, on both sides.
            call.isPlaced = true;
            tellPeer(call, "call:accept", { canAttach: true });
        },
        [running, prepare, tellPeer, lose],
    );

    /** The red button, in every state */
    const hangUp = useCallback(
        (call: Call) => {
            const state = running.state();
            if (state === "ringing") {
                end(call, null, { tell: "call:reject", outcome: { status: "declined", endedBy: "self" } });
                running.dismiss();
            } else if (state === "calling") {
                end(call, null, { tell: "call:cancel", outcome: { status: "cancelled", endedBy: "self" } });
            } else {
                end(call, null, { tell: "call:end", outcome: { status: "ended-while-connecting", endedBy: "self" } });
            }
        },
        [running, end],
    );

    useEffect(() => {
        /** The running call, if the signal is about that one. */
        const currentCall = ({ callId }: CallSignal) => {
            const call = running.current();
            return call && !call.group && callId === call.id ? call : null;
        };

        const onInvite = ({ from, roomId, callId, kind }: CallInvite) => {
            // The server only sends this to someone who isn't in a call.
            if (!from || !roomId || !callId || running.current()) return;

            const chat = chats.current.find((item) => item.roomId === roomId);
            const peer = [...(chat?.allMembers ?? []), chat?.user].find((member) => member?._id === from);
            const call = running.begin(
                {
                    id: callId,
                    roomId,
                    peer: peer ?? { _id: from },
                    kind: kind === "video" ? "video" : "audio",
                    isIncoming: true,
                },
                "ringing",
            );
            running.wait(ANSWER_MS, () => end(call, "Missed call."));
        };

        const onAccept = (signal: CallSignal) => {
            const call = currentCall(signal);
            // For the caller, and for the tab that accepted. A tab where it still rings gets call:handled.
            if (call && running.state() === (call.isIncoming ? "connecting" : "calling")) connect(call);
        };

        const onOffer = async (signal: SdpSignal) => {
            const call = currentCall(signal);
            if (!call || !signal.sdp || running.state() === "ringing") return;

            try {
                const sdp = await connectDirectly(call)?.answer(signal.sdp);
                if (sdp && running.isCurrent(call)) tellPeer(call, "webrtc:answer", { sdp });
            } catch (err) {
                console.error("Failed to answer the call", err);
                // A later offer only looks for a better way, and may still come again.
                if (!call.connectedAt) lose(call, "Could not establish the call.");
            }
        };

        const onAnswer = async (signal: SdpSignal) => {
            const call = currentCall(signal);
            if (!(call?.sound instanceof DirectSound) || !signal.sdp) return;

            try {
                await call.sound.setRemoteDescription(signal.sdp);
            } catch (err) {
                console.error("Failed to use the answer to the call", err);
                if (!call.connectedAt) lose(call, "Could not establish the call.");
            }
        };

        const onIce = (signal: IceSignal) => {
            const sound = currentCall(signal)?.sound;
            if (signal.candidate && sound instanceof DirectSound) sound.addCandidate(signal.candidate);
        };

        // The other side, or the server, ended this call.
        const endedWith = (message: string, outcome: CallOutcome) => (signal: CallSignal) => {
            const call = currentCall(signal);
            if (call) end(call, message, { outcome });
        };

        const onRefused = (signal: CallSignal & { reason?: string }) => {
            const call = currentCall(signal);
            if (call) end(call, REFUSED[signal.reason ?? ""] ?? "This call can't be made.");
        };

        // Closing the page hangs up. Otherwise the other side would wait for a reconnect.
        const onPageHide = () => {
            const call = running.current();
            if (call && !call.group && running.state() !== "ringing") {
                tellPeer(call, running.state() === "calling" ? "call:cancel" : "call:end");
            }
        };

        const listeners = {
            "call:invite": onInvite,
            "call:accept": onAccept,
            "call:reject": endedWith("Call declined.", { status: "declined", endedBy: "peer" }),
            "call:cancel": endedWith("Missed call.", { status: "cancelled", endedBy: "peer" }),
            "call:end": endedWith("Call ended.", { status: "ended-while-connecting", endedBy: "peer" }),
            "call:busy": endedWith("They are already on another call.", { status: "declined", endedBy: "peer" }),
            "call:unavailable": endedWith("They can't be reached right now. They will see that you called.", { status: "missed", endedBy: "timeout" }),
            "call:missed": endedWith("No answer.", { status: "missed", endedBy: "timeout" }),
            "call:refused": onRefused,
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
    }, [socket, chats, running, connect, connectDirectly, end, lose, tellPeer]);

    return { start, accept, hangUp, latestCallLog };
};
