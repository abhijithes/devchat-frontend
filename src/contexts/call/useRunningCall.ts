import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { describeMicrophoneError, requestMicrophone, stopStream } from "./microphone";
import type { SoundEvents } from "./sound";
import type { Call, CallState, CallView } from "./types";

const NO_CALL: CallView = {
    state: "idle",
    roomId: null,
    peer: null,
    group: null,
    isIncoming: false,
    connectedAt: null,
    people: [],
    amISpeaking: false,
    isMuted: false,
    isReconnecting: false,
    isSoundBlocked: false,
    message: null,
};

/** How long a call waits for a connection that was lost. */
const RECONNECT_MS = 20_000;
/** How long the screen says how the call ended. */
const GOODBYE_MS = 3_000;

/**
 * The one call this tab can have, between two people or in a group: what the screen shows, the
 * microphone and the sound. usePrivateCall and useGroupCall decide what happens to it.
 */
export const useRunningCall = () => {
    const [view, setView] = useState<CallView>(NO_CALL);

    // What the socket and the sound report goes to handlers that outlive a render, so they read
    // the call from here. There is one from the first ring until it ends.
    const callRef = useRef<Call | null>(null);
    const stateRef = useRef<CallState>("idle");
    // Each call waits for one thing at a time: an answer, a connection, or to be gone from the screen.
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    const show = useCallback((change: Partial<CallView>) => {
        if (change.state) stateRef.current = change.state;
        setView((prev) => ({ ...prev, ...change }));
    }, []);

    const wait = useCallback((ms: number, then: () => void) => {
        clearTimeout(timer.current);
        timer.current = setTimeout(then, ms);
    }, []);

    const begin = useCallback(
        (details: Omit<Call, "startedAt">, state: CallState): Call => {
            clearTimeout(timer.current);
            const call: Call = { ...details, startedAt: new Date() };
            callRef.current = call;
            const { roomId, peer, group = null, isIncoming } = call;
            show({ ...NO_CALL, state, roomId, peer, group, isIncoming });
            return call;
        },
        [show],
    );

    /** Lets go of the microphone and the sound. Safe to call when there is no call. */
    const release = useCallback(() => {
        const call = callRef.current;
        callRef.current = null;
        clearTimeout(timer.current);
        call?.sound?.close();
        stopStream(call?.microphone);
    }, []);
    useEffect(() => release, [release]);

    /** Closes the call screen without a word. */
    const dismiss = useCallback(() => {
        release();
        show(NO_CALL);
    }, [release, show]);

    /** Ends the call here, and says how. A problem stays until the person closes it. */
    const finish = useCallback(
        (message: string | null, isProblem = false) => {
            release();
            show({ state: "ended", isMuted: false, isReconnecting: false, isSoundBlocked: false, message });
            if (!isProblem) wait(GOODBYE_MS, dismiss);
        },
        [release, show, wait, dismiss],
    );

    const isCurrent = useCallback((call: Call) => callRef.current === call, []);

    /** Asks for the microphone. Answers what is wrong, or null. The call may have ended meanwhile. */
    const openMicrophone = useCallback(async (call: Call): Promise<string | null> => {
        try {
            const microphone = await requestMicrophone(call.kind);
            // Ended while the browser asked for permission, or the button was pressed twice
            if (callRef.current !== call || call.microphone) stopStream(microphone);
            else call.microphone = microphone;
            return null;
        } catch (err) {
            return describeMicrophoneError(err);
        }
    }, []);

    /** What the sound of this call reports. `onLost` ends the call. */
    const soundEvents = useCallback(
        (call: Call, onLost: SoundEvents["onLost"]): SoundEvents => ({
            onChange: ({ isConnected, people, amISpeaking }) => {
                if (callRef.current !== call) return;
                show({ people, amISpeaking });

                // Between two people, it needs the other one.
                if (isConnected && (call.group || people.length > 0)) {
                    clearTimeout(timer.current);
                    call.isReconnecting = false;
                    call.connectedAt ??= new Date();
                    show({ state: "active", isReconnecting: false, connectedAt: call.connectedAt });
                } else if (call.connectedAt && !call.isReconnecting) {
                    call.isReconnecting = true;
                    show({ isReconnecting: true });
                    wait(RECONNECT_MS, () => onLost("Connection lost. The call has ended."));
                }
            },
            onLost: (message, wasClosed) => {
                if (callRef.current === call) onLost(message, wasClosed);
            },
            onBlocked: (isSoundBlocked) => {
                if (callRef.current === call) show({ isSoundBlocked });
            },
        }),
        [show, wait],
    );

    const toggleMute = useCallback(() => {
        const call = callRef.current;
        if (!call?.microphone) return;

        const isMuted = !call.isMuted;
        call.isMuted = isMuted;
        // Before there is a connection, the microphone itself is silent.
        call.microphone.getAudioTracks().forEach((track) => (track.enabled = !isMuted));
        call.sound?.setMuted(isMuted);
        show({ isMuted });
    }, [show]);

    const playSound = useCallback(() => callRef.current?.sound?.play(), []);

    const running = useMemo(
        () => ({
            current: () => callRef.current,
            state: () => stateRef.current,
            isCurrent,
            begin,
            show,
            wait,
            finish,
            dismiss,
            openMicrophone,
            soundEvents,
        }),
        [isCurrent, begin, show, wait, finish, dismiss, openMicrophone, soundEvents],
    );

    return { view, running, toggleMute, playSound };
};

export type RunningCall = ReturnType<typeof useRunningCall>["running"];
