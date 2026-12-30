// Service worker: shows what the server pushes while DevChat is closed or out of view, and opens the
// right page when it is pressed. The messages are described in docs/api.md of the server.

// Where the server is. The app passes it on when it registers this file (src/utils/pushNotifications.ts).
const api = new URL(self.location.href).searchParams.get("api");

// Apple stops the notifications of an app that gets a message and shows nothing.
const { userAgent } = self.navigator;
const mustShow = /AppleWebKit/.test(userAgent) && !/Chrome|Chromium/.test(userAgent);

// A notification makes one sound. A call shows it again until someone answers, about as long as it rings.
const RING_AGAIN_MS = 8 * 1000;
const RINGS = 5;
const RING_VIBRATION = [500, 250, 500, 250, 500];

self.addEventListener("install", () => {
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(clients.claim());
});

const openPages = () => clients.matchAll({ type: "window", includeUncontrolled: true });

const isInView = async () => (await openPages()).some((page) => page.visibilityState === "visible");

const show = (title, options) =>
    self.registration.showNotification(title, { icon: "/icon-192.png", badge: "/badge-96.png", ...options });

// ---------- calls ----------

// Calls that were answered or are over. The push services don't always keep the order.
const finished = new Set();

const tagOf = (callId) => `call-${callId}`;

const isStillShown = async (tag) =>
    (await self.registration.getNotifications({ tag })).some((notification) => notification.data?.call?.event === "ring");

const actionsOf = (call) => {
    if (call.isGroup) return [{ action: "answer", title: "Join" }, { action: "close", title: "Not now" }];
    const answer = { action: "answer", title: "Answer" };
    return api && call.declineToken ? [answer, { action: "decline", title: "Decline" }] : [answer];
};

const ring = async ({ title, body, url, call }) => {
    const tag = tagOf(call.id);
    for (let round = 0; round < (mustShow ? 1 : RINGS); round += 1) {
        if (round > 0) {
            await new Promise((resolve) => setTimeout(resolve, RING_AGAIN_MS));
            // They answered it or put it away.
            if (!(await isStillShown(tag))) return;
        }
        if (finished.has(call.id)) return;
        // The app rings by itself then.
        if (!mustShow && (await isInView())) return;
        await show(title, {
            body,
            tag,
            renotify: true,
            requireInteraction: true,
            vibrate: RING_VIBRATION,
            actions: actionsOf(call),
            data: { url, call },
        });
    }
};

const stopRinging = async (callId) => {
    const notifications = await self.registration.getNotifications({ tag: tagOf(callId) });
    notifications.forEach((notification) => notification.close());
};

const onCall = async (message) => {
    const { call, title, body, url } = message;
    if (call.event === "ring") return ring(message);

    finished.add(call.id);
    // The app tells them about a missed call itself when they look at it.
    if (call.event === "missed" && (mustShow || !(await isInView()))) {
        return show(title, { body, tag: tagOf(call.id), data: { url, call } });
    }
    return stopRinging(call.id);
};

// ---------- everything ----------

self.addEventListener("push", (event) => {
    if (!event.data) return;

    let message;
    try {
        message = event.data.json();
    } catch {
        message = { body: event.data.text() };
    }

    event.waitUntil(
        message.call
            ? onCall(message)
            : show(message.title || "DevChat", {
                  body: message.body || "",
                  tag: "devchat-notification",
                  renotify: true,
                  data: { url: message.url || "/" },
              })
    );
});

/** Shows a page in the DevChat that is open, without loading it again, because that would end a call. */
const open = async (url) => {
    const pages = await openPages();
    const page = pages.find((item) => item.visibilityState === "visible") ?? pages[0];
    if (!page) return clients.openWindow(url);
    // The app listens for this in src/utils/useNotificationClicks.ts.
    page.postMessage({ type: "open", url });
    return page.focus();
};

const decline = (call) =>
    fetch(`${api}/call/decline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callId: call.id, token: call.declineToken }),
    });

self.addEventListener("notificationclick", (event) => {
    const { url = "/", call } = event.notification.data ?? {};
    event.notification.close();

    if (event.action === "close") return;
    if (call?.event !== "ring") return event.waitUntil(open(url));

    finished.add(call.id);
    if (event.action === "decline") return event.waitUntil(decline(call));
    // The app reads this in src/contexts/call/useOpenedCall.ts.
    event.waitUntil(open(`${url}?call=${encodeURIComponent(call.id)}${event.action === "answer" ? "&answer=1" : ""}`));
});
