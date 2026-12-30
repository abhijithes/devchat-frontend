import { useCallback, useSyncExternalStore } from "react";
import { isPushSupported, requestPermission, subscribeToPush } from "./pushNotifications";

const CHANGED = "notificationPermissionChanged";
const DISMISSED_KEY = "DEV_CHATS_NOTI_ASKED";

export type NotificationState =
    /** This device gets them. */
    | "on"
    /** Nobody asked yet, or the question was closed without an answer. */
    | "off"
    /** Refused. Only the settings of the browser can change it. */
    | "blocked"
    /** An iPhone or iPad, where only an app on the Home Screen can have them. */
    | "needs-home-screen"
    | "unsupported";

const read = (): NotificationState => {
    if (!isPushSupported()) return /iPhone|iPad/.test(navigator.userAgent) ? "needs-home-screen" : "unsupported";
    if (Notification.permission === "granted") return "on";
    return Notification.permission === "denied" ? "blocked" : "off";
};

const isDismissed = () => localStorage.getItem(DISMISSED_KEY) !== null;

const subscribe = (onChange: () => void) => {
    window.addEventListener(CHANGED, onChange);
    // They may come back from the settings of the browser.
    window.addEventListener("focus", onChange);
    return () => {
        window.removeEventListener(CHANGED, onChange);
        window.removeEventListener("focus", onChange);
    };
};
const changed = () => window.dispatchEvent(new Event(CHANGED));

/** Whether this device gets notifications, and with them calls while DevChat is closed. */
export const useNotificationPermission = () => {
    const state = useSyncExternalStore(subscribe, read);
    const wasDismissed = useSyncExternalStore(subscribe, isDismissed);

    /** Has to come from a press, because an iPhone doesn't ask otherwise. False when it didn't work. */
    const turnOn = useCallback(async () => {
        const permission = await requestPermission();
        changed();
        return permission !== "granted" || subscribeToPush();
    }, []);

    /** Don't offer it by ourselves again. The settings still do. */
    const dismiss = useCallback(() => {
        localStorage.setItem(DISMISSED_KEY, "later");
        changed();
    }, []);

    return { state, shouldOffer: state === "off" && !wasDismissed, turnOn, dismiss };
};
