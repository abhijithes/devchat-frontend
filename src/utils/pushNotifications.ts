import { api_url, endpoints } from "../constant/constant";
import { getPushKey } from "../services/push-service";
import api from "./axios";

/** Told to the window after the browser asked. */
export const PERMISSION_CHANGED = "notificationPermissionChanged";

/**
 * Convert a URL-safe base64 string to a Uint8Array for pushManager.subscribe()
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

/**
 * Check if push notifications are supported in this browser
 */
export function isPushSupported(): boolean {
    return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** Apple's browsers only ask for permission after a press, so the app offers it instead of asking by itself. */
const isApple = () => /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium/.test(navigator.userAgent);

/** Whether the browser asks when nobody pressed anything. */
export const canAskWithoutPress = () => !isApple();

/**
 * Register the service worker, or take in its newest version. It can't read the app's settings, so its
 * address says where the server is.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    try {
        return await navigator.serviceWorker.register(`/sw.js?api=${encodeURIComponent(api_url)}`, { scope: "/" });
    } catch (error) {
        console.error("[Push] SW registration failed:", error);
        return null;
    }
}

/**
 * Request notification permission from the user
 */
export async function requestPermission(): Promise<NotificationPermission> {
    if (!isPushSupported()) return "denied";
    const permission = await Notification.requestPermission();
    window.dispatchEvent(new Event(PERMISSION_CHANGED));
    return permission;
}

const isSameKey = (subscription: PushSubscription, key: Uint8Array) => {
    const current = subscription.options.applicationServerKey;
    return !!current && String(new Uint8Array(current)) === String(key);
};

/**
 * Subscribe to push notifications and save the subscription to the backend
 */
export async function subscribeToPush(): Promise<boolean> {
    try {
        const publicKey = await getPushKey();
        if (!publicKey) {
            console.warn("[Push] The server sends no notifications");
            return false;
        }

        if (!(await registerServiceWorker())) return false;
        const registration = await navigator.serviceWorker.ready;
        const key = urlBase64ToUint8Array(publicKey);

        let subscription = await registration.pushManager.getSubscription();
        // Made for another key, so nothing from this server would arrive.
        if (subscription && !isSameKey(subscription, key)) {
            await subscription.unsubscribe();
            subscription = null;
        }
        subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });

        await api.post(endpoints.subscribeToPush, subscription);
        return true;
    } catch (error) {
        console.error("[Push] subscribeToPush failed:", error);
        return false;
    }
}

/** Takes away what was shown in this browser: about one chat, or everything. */
export async function closeNotifications(roomId?: string): Promise<void> {
    // Not serviceWorker.ready: that never answers when no worker was registered.
    const registration = await navigator.serviceWorker?.getRegistration("/");
    // The tag comes from public/sw.js.
    const shown = await registration?.getNotifications(roomId ? { tag: `chat-${roomId}` } : undefined);
    shown?.forEach((notification) => notification.close());
}

/**
 * Changing the password removes the account's subscriptions from the server. This browser goes on
 * getting notifications if it did before.
 */
export async function renewPushSubscription(): Promise<void> {
    if (isPushSupported() && Notification.permission === "granted") await subscribeToPush();
}

/**
 * Unsubscribe from push notifications. Logging out has removed the token already, so it comes as an argument.
 */
export async function unsubscribeFromPush(token: string): Promise<boolean> {
    try {
        if (!isPushSupported()) return true;

        // They show what this account may read.
        await closeNotifications().catch((error) => console.error("[Push] Could not close notifications:", error));

        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();

        if (!subscription) return true;

        const endpoint = subscription.endpoint;
        await subscription.unsubscribe();

        await api.post(endpoints.unsubscribeFromPush, { endpoint }, { headers: { Authorization: `Bearer ${token}` } });

        return true;
    } catch (error) {
        console.error("[Push] Push unsubscribe failed:", error);
        return false;
    }
}
