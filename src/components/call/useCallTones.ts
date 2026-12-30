import { useEffect } from "react";
import { CallRingtone, CallWaitingTone } from "../../constant/audio-files";

const useLoop = (source: string, isPlaying: boolean) => {
    useEffect(() => {
        if (!isPlaying) return;

        const tone = new Audio(source);
        tone.loop = true;
        // Browsers can block sound until something was pressed. The screen shows the call anyway.
        tone.play().catch(() => {});

        return () => {
            tone.pause();
            tone.currentTime = 0;
        };
    }, [source, isPlaying]);
};

/** Rings for an incoming call, and lets the caller hear that it rings. */
export const useCallTones = (isRinging: boolean, isWaiting: boolean) => {
    useLoop(CallRingtone, isRinging);
    useLoop(CallWaitingTone, isWaiting);
};
