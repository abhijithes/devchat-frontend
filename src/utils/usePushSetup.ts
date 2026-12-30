import { useEffect } from "react";
import {
    canAskWithoutPress,
    isPushSupported,
    registerServiceWorker,
    requestPermission,
    subscribeToPush,
} from "./pushNotifications";
import { getToken } from "./token";

/**
 * Automatically sets up push notifications after the user logs in.
 * Polls for the auth token since AppLayout mounts before the user is logged in.
 * Fails gracefully on unsupported platforms or if the user denies permission.
 */
export function usePushSetup() {
    useEffect(() => {

        if (!isPushSupported()) return;

        let disposed = false;
        let hasSubscribed = false;

        const setup = async () => {
            if (hasSubscribed || disposed) return;

            if (!getToken()) return;


            // Stop polling once we have a token
            hasSubscribed = true;

            // 1. Register service worker (idempotent)
            await registerServiceWorker();

            // 2. Check existing permission
            if (Notification.permission === "granted") {
                await subscribeToPush();
                return;
            }

            if (Notification.permission === "denied") {
                return;
            }

            // 3. Permission not yet decided — request it. NotificationOffer does where that needs a press.
            if (!canAskWithoutPress()) return;
            const permission = await requestPermission();

            if (permission === "granted" && !disposed) {
                await subscribeToPush();
            }
        };

        // Try immediately
        setup();

        // Poll for token (AppLayout mounts before user logs in)
        const interval = setInterval(() => {
            if (!hasSubscribed) setup();
        }, 2000);

        return () => {
            disposed = true;
            clearInterval(interval);
        };
    }, []);
}
