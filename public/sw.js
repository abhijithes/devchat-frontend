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

const APP_ICON = "/icon-192.png";

const show = (title, options) =>
    self.registration
        .showNotification(title, { icon: APP_ICON, badge: "/badge-96.png", ...options })
        // A plain one is better than none, whatever this browser didn't like about the pictures.
        .catch(() => self.registration.showNotification(title, { ...options, icon: undefined }));

const shownWith = (tag) => self.registration.getNotifications({ tag });

const takeAway = async (tag) => (await shownWith(tag)).forEach((notification) => notification.close());

// ---------- whose picture ----------

const PICTURE_SIZE = 192;
const MAX_WAIT_MS = 3000;

// The same as in src/components/userIcon/Avatar.tsx: red, blue, green, yellow, purple, pink, indigo and teal.
const COLORS = [
    ["#c10007", "#ff6467"],
    ["#1447e6", "#51a2ff"],
    ["#008236", "#05df72"],
    ["#a65f00", "#fdc700"],
    ["#8200db", "#c27aff"],
    ["#c6005c", "#fb64b6"],
    ["#432dd7", "#7c86ff"],
    ["#00786f", "#00d5be"],
];
const colorsOf = (name) => COLORS[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % COLORS.length];

/** Null when the picture is gone, isn't one or takes too long. */
const load = async (url) => {
    const answer = await fetch(url, { signal: AbortSignal.timeout(MAX_WAIT_MS) });
    return answer.ok ? createImageBitmap(await answer.blob()) : null;
};

// A TypeError means that this file may not read the picture. The browser itself still can.
const orNull = (error) => {
    if (error instanceof TypeError) throw error;
    return null;
};

const drawPhoto = (context, photo) => {
    const scale = PICTURE_SIZE / Math.min(photo.width, photo.height);
    const [width, height] = [photo.width * scale, photo.height * scale];
    context.drawImage(photo, (PICTURE_SIZE - width) / 2, (PICTURE_SIZE - height) / 2, width, height);
};

const drawLetter = (context, name) => {
    const gradient = context.createLinearGradient(0, 0, PICTURE_SIZE, 0);
    colorsOf(name).forEach((color, index) => gradient.addColorStop(index, color));
    context.fillStyle = gradient;
    context.fillRect(0, 0, PICTURE_SIZE, PICTURE_SIZE);
    context.fillStyle = "#ffffff";
    context.font = `bold ${PICTURE_SIZE / 2}px sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText([...name.trim()][0].toUpperCase(), PICTURE_SIZE / 2, PICTURE_SIZE * 0.53);
};

const toAddress = async (canvas) => {
    const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
    return `data:image/png;base64,${btoa(bytes.reduce((text, byte) => text + String.fromCharCode(byte), ""))}`;
};

const draw = async (from) => {
    try {
        const canvas = new OffscreenCanvas(PICTURE_SIZE, PICTURE_SIZE);
        const context = canvas.getContext("2d");
        context.arc(PICTURE_SIZE / 2, PICTURE_SIZE / 2, PICTURE_SIZE / 2, 0, 2 * Math.PI);
        context.clip();
        const photo = from.picture && (await load(from.picture).catch(orNull));
        if (photo) drawPhoto(context, photo);
        else drawLetter(context, from.name);
        return await toAddress(canvas);
    } catch {
        return from.picture || APP_ICON;
    }
};

/** The round picture of a person, or the first letter of the name, as everywhere in DevChat. */
const pictureOf = (from) => {
    // Apple always shows the icon of the app.
    if (mustShow || !from?.name?.trim()) return APP_ICON;
    // Whatever takes long here must never hold back the message itself.
    const tooLong = new Promise((resolve) => setTimeout(resolve, MAX_WAIT_MS + 1000, from.picture || APP_ICON));
    return Promise.race([draw(from), tooLong]);
};

// ---------- chats ----------

// One notification for each chat. The server sends all of it every time, the newest message first.
const onChat = async ({ chat, title, body, url, from }) => {
    // Also in src/utils/pushNotifications.ts, for when the chat is opened.
    const tag = `chat-${chat.id}`;
    if (chat.event === "read") return takeAway(tag);

    const name = Number(chat.count) === 1 ? title : `${title} (${chat.count})`;
    const data = { url, chat };
    // Safari keeps the older ones beside it, so there each has only its own message.
    if (mustShow) return show(name, { body: body.split("\n")[0], tag, data });

    const icon = await pictureOf(from);
    const [current] = await shownWith(tag);
    // They put it away already.
    if (chat.event === "changed" && !current) return;
    // The push services don't always keep the order.
    if (current?.data?.chat?.at > chat.at) return;
    return show(name, { body, tag, icon, data, renotify: chat.event === "messages" });
};

// ---------- calls ----------

// Calls that were answered or are over. The push services don't always keep the order.
const finished = new Set();

const tagOf = (callId) => `call-${callId}`;

const isStillShown = async (tag) =>
    (await shownWith(tag)).some((notification) => notification.data?.call?.event === "ring");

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

const onCall = async (message) => {
    const { call, title, body, url } = message;
    if (call.event === "ring") return ring(message);

    finished.add(call.id);
    // The app tells them about a missed call itself when they look at it.
    if (call.event === "missed" && (mustShow || !(await isInView()))) {
        return show(title, { body, tag: tagOf(call.id), data: { url, call } });
    }
    return takeAway(tagOf(call.id));
};

// ---------- everything ----------

const onMessage = async (message) => {
    // Some about chats also have a call, for browsers with an older version of this file.
    if (message.chat) return onChat(message);
    if (message.call) return onCall(message);
    // Without a tag, so that news about one thing doesn't take the place of another.
    const { title = "DevChat", body = "", url = "/", from } = message;
    return show(title, { body, icon: await pictureOf(from), data: { url } });
};

self.addEventListener("push", (event) => {
    if (!event.data) return;

    let message;
    try {
        message = event.data.json();
    } catch {
        message = { body: event.data.text() };
    }

    event.waitUntil(onMessage(message));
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
