import { useEffect } from "react";
import {
    canAskWithoutPress,
    isPushSupported,
    registerServiceWorker,
    requestPermission,
    subscribeToPush,
} from "./pushNotifications";
import { getToken } from "./token";

/** How soon a sign-up that failed is tried again. Each time takes twice as long, up to the longest. */
export const RETRY_MS = 30 * 1000;
const LONGEST_RETRY_MS = 10 * 60 * 1000;

/**
 * A phone keeps DevChat open for days, and browsers can drop a sign-up at any time. So it is repeated when
 * someone comes back to the app after this long.
 */
export const RENEW_MS = 60 * 60 * 1000;

/**
 * Signs this browser up for notifications as soon as someone is logged in, and keeps it that way.
 * Does nothing where there are none or the person said no.
 */
export function usePushSetup() {
    useEffect(() => {
        if (!isPushSupported()) return;

        let isDisposed = false;
        let isBusy = false;
        let hasStarted = false;
        let hasAsked = false;
        let fails = 0;
        let retry: ReturnType<typeof setTimeout>;
        // The account that is signed up, by its token, because another tab can change it.
        let signedUp: { token: string; at: number } | undefined;

        /** Whether it worked, or null when notifications aren't allowed. */
        const signUp = async () => {
            await registerServiceWorker();
            // NotificationOffer asks where that needs a press.
            if (Notification.permission === "default" && !hasAsked && canAskWithoutPress()) {
                hasAsked = true;
                await requestPermission();
            }
            return Notification.permission === "granted" ? subscribeToPush() : null;
        };

        const setup = async () => {
            const token = getToken();
            if (!token || isBusy || isDisposed) return;
            if (signedUp?.token === token && Date.now() - signedUp.at < RENEW_MS) return;

            isBusy = true;
            hasStarted = true;
            clearTimeout(retry);
            const worked = await signUp().catch(() => false);
            isBusy = false;

            if (isDisposed || worked === null) return;
            if (worked) {
                signedUp = { token, at: Date.now() };
                fails = 0;
            } else {
                retry = setTimeout(setup, Math.min(RETRY_MS * 2 ** fails, LONGEST_RETRY_MS));
                fails += 1;
            }
        };

        const onVisibility = () => {
            if (document.visibilityState === "visible") setup();
        };

        setup();
        // AppLayout is there before anyone is logged in.
        const waitForLogin = setInterval(() => {
            if (!hasStarted) setup();
        }, 2000);
        document.addEventListener("visibilitychange", onVisibility);

        return () => {
            isDisposed = true;
            clearTimeout(retry);
            clearInterval(waitForLogin);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, []);
}
