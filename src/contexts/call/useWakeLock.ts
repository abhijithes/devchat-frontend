import { useEffect } from "react";

/** Keeps the screen on. A phone that goes to sleep may stop the microphone, and with it the call. */
export const useWakeLock = (isNeeded: boolean) => {
    useEffect(() => {
        if (!isNeeded || !("wakeLock" in navigator)) return;

        let lock: WakeLockSentinel | undefined;
        let isOver = false;
        const request = async () => {
            if (document.visibilityState !== "visible") return;
            try {
                lock = await navigator.wakeLock.request("screen");
                if (isOver) lock.release();
            } catch {
                // For example when the battery is low. The call works without it.
            }
        };
        request();
        // The browser takes it back whenever the page is hidden.
        document.addEventListener("visibilitychange", request);

        return () => {
            isOver = true;
            document.removeEventListener("visibilitychange", request);
            lock?.release();
        };
    }, [isNeeded]);
};
