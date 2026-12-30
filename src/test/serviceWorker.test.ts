import { beforeEach, describe, expect, it, vi } from "vitest";
import source from "../../public/sw.js?raw";

interface Shown {
    title: string;
    tag?: string;
    body?: string;
    icon?: string;
    renotify?: boolean;
    actions?: { action: string }[];
    data?: { url?: string; call?: { id: string; event: string } };
    close: () => void;
}
type Listener = (event: object) => void;

const CHROME = "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

/** Runs the real file with stand-ins for what the browser gives it. */
const startWorker = (userAgent = CHROME) => {
    const listeners = new Map<string, Listener>();
    const worker = {
        shown: [] as Shown[],
        /** Every time something was shown, also in place of the same. */
        alerts: 0,
        pages: [] as { visibilityState: string; postMessage: ReturnType<typeof vi.fn>; focus: () => void }[],
        opened: [] as string[],
        requests: [] as { url: string; body: unknown }[],
        /** Which pictures the browser doesn't take. */
        refuses: (() => false) as (icon?: string) => boolean,
        /** Sends an event and gives back what the browser would wait for. */
        send: (type: string, event: object) => {
            let done: Promise<unknown> = Promise.resolve();
            listeners.get(type)?.({ ...event, waitUntil: (promise: Promise<unknown>) => (done = Promise.resolve(promise)) });
            return done;
        },
        push: (message: object) => worker.send("push", { data: { json: () => message } }),
        press: (action = "") => worker.send("notificationclick", { action, notification: worker.shown[0] }),
    };
    const remove = (notification: Shown) => (worker.shown = worker.shown.filter((item) => item !== notification));
    const self = {
        location: { href: "https://app.test/sw.js?api=https%3A%2F%2Fserver.test%2Fapi" },
        navigator: { userAgent },
        skipWaiting: () => {},
        addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
        registration: {
            showNotification: async (title: string, options: Omit<Shown, "title" | "close">) => {
                if (worker.refuses(options.icon)) throw new TypeError("No");
                const notification: Shown = { title, ...options, close: () => remove(notification) };
                const index = worker.shown.findIndex(({ tag }) => tag && tag === options.tag);
                // One with the same tag takes the place of the last.
                if (index < 0) worker.shown.push(notification);
                else worker.shown[index] = notification;
                worker.alerts += 1;
            },
            getNotifications: async ({ tag }: { tag: string }) => worker.shown.filter((item) => item.tag === tag),
        },
    };
    const clients = { claim: () => {}, matchAll: async () => worker.pages, openWindow: (url: string) => worker.opened.push(url) };
    const fetch = async (url: string, { body }: { body?: string }) => {
        if (body) return worker.requests.push({ url, body: JSON.parse(body) });
        if (url.includes("private")) throw new TypeError("Failed to fetch");
        return { ok: !url.includes("gone"), blob: async () => url };
    };
    new Function("self", "clients", "fetch", "OffscreenCanvas", "createImageBitmap", source)(
        self,
        clients,
        fetch,
        FakeCanvas,
        (url: string) => (url.includes("never") ? new Promise(() => {}) : Promise.resolve({ url, width: 400, height: 200 })),
    );
    return worker;
};

/** Its "picture" is a list of what was drawn. */
class FakeCanvas {
    drawn: unknown[] = [];
    getContext() {
        const nothing = () => {};
        return {
            arc: nothing,
            clip: nothing,
            fillRect: nothing,
            createLinearGradient: () => ({ addColorStop: (_: number, color: string) => this.drawn.push(color) }),
            fillText: (letter: string) => this.drawn.push(letter),
            drawImage: ({ url }: { url: string }, ...place: number[]) => this.drawn.push(url, ...place),
        };
    }
    async convertToBlob() {
        return { arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(this.drawn)).buffer };
    }
}
const drawnIn = (icon = "") => JSON.parse(atob(icon.replace("data:image/png;base64,", ""))) as unknown[];

const call = { id: "c-1", event: "ring", declineToken: "secret" };
const ring = { title: "Ben Roy", body: "Incoming voice call", url: "/chat/room-1", call };
const page = (visibilityState: string) => ({ visibilityState, postMessage: vi.fn(), focus: () => {} });

describe("the notification of a call", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        return () => void vi.useRealTimers();
    });

    it("rings again until it was put away, and never forever", async () => {
        const worker = startWorker();
        worker.push(ring);
        await vi.advanceTimersByTimeAsync(9_000);
        expect(worker.alerts).toBe(2);
        expect(worker.shown).toMatchObject([{ title: "Ben Roy", tag: "call-c-1", actions: [{ action: "answer" }, { action: "decline" }] }]);
        worker.shown[0].close();
        await vi.advanceTimersByTimeAsync(60_000);
        expect(worker.alerts).toBe(2);

        worker.push({ ...ring, call: { ...call, id: "c-2" } });
        await vi.advanceTimersByTimeAsync(10 * 60_000);
        expect(worker.alerts).toBe(7);
    });

    it("goes away when the call is over, and turns into a missed one", async () => {
        const worker = startWorker();
        worker.push(ring);
        await vi.advanceTimersByTimeAsync(1_000);
        await worker.push({ url: "/", call: { id: "c-1", event: "over" } });
        expect(worker.shown).toEqual([]);
        // Too late: the messages came in the wrong order.
        await worker.push(ring);
        expect(worker.shown).toEqual([]);

        worker.push({ ...ring, call: { ...call, id: "c-2" } });
        await vi.advanceTimersByTimeAsync(1_000);
        await worker.push({ title: "Ben Roy", body: "Missed call", url: "/chat/room-1", call: { id: "c-2", event: "missed" } });
        await vi.advanceTimersByTimeAsync(60_000);
        expect(worker.shown).toMatchObject([{ tag: "call-c-2", body: "Missed call" }]);
        await worker.press();
        expect(worker.opened).toEqual(["/chat/room-1"]);
    });

    it("leaves the ringing to a DevChat that is in view, except where Apple wants something shown", async () => {
        const worker = startWorker();
        worker.pages = [page("visible")];
        await worker.push(ring);
        expect(worker.alerts).toBe(0);

        const iPhone = startWorker(IPHONE);
        iPhone.pages = [page("visible")];
        await iPhone.push(ring);
        expect(iPhone.alerts).toBe(1);
    });

    it("answers in the DevChat that is open, or opens one", async () => {
        const worker = startWorker();
        worker.pages = [page("hidden")];
        worker.push(ring);
        await vi.advanceTimersByTimeAsync(0);
        await worker.press("answer");
        expect(worker.pages[0].postMessage).toHaveBeenCalledWith({ type: "open", url: "/chat/room-1?call=c-1&answer=1" });
        expect(worker.opened).toEqual([]);

        worker.pages = [];
        worker.push({ ...ring, call: { ...call, id: "c-2" } });
        await vi.advanceTimersByTimeAsync(0);
        await worker.press();
        expect(worker.opened).toEqual(["/chat/room-1?call=c-2"]);
    });

    it("declines without opening anything", async () => {
        const worker = startWorker();
        worker.push(ring);
        await vi.advanceTimersByTimeAsync(0);
        await worker.press("decline");
        expect(worker.requests).toEqual([{ url: "https://server.test/api/call/decline", body: { callId: "c-1", token: "secret" } }]);
        expect(worker.opened).toEqual([]);
        await vi.advanceTimersByTimeAsync(60_000);
        expect(worker.alerts).toBe(1);
    });
});

describe("the notification of a chat", () => {
    const from = { name: "Ben", picture: "https://pictures.test/ben.png" };
    const chatMessage = (body: string, chat: object = {}, more: object = {}) => ({
        title: "Ben Roy",
        body,
        url: "/chat/room-1",
        from,
        chat: { id: "room-1", event: "messages", count: "1", at: 1, ...chat },
        ...more,
    });

    it("stays one, with all unread messages, beside those of other chats", async () => {
        const worker = startWorker();
        await worker.push(chatMessage("Hi"));
        expect(worker.shown).toMatchObject([{ title: "Ben Roy", body: "Hi", tag: "chat-room-1" }]);
        await worker.push(chatMessage("Are you there?\nHi", { count: "2", at: 2 }));
        await worker.push(chatMessage("Cara: Hello", { id: "room-2" }, { title: "Team", url: "/chat/room-2" }));
        await worker.push({ ...ring, call: { ...call, event: "missed" } });
        expect(worker.shown.map(({ title, body }) => [title, body])).toEqual([
            ["Ben Roy (2)", "Are you there?\nHi"],
            ["Team", "Cara: Hello"],
            ["Ben Roy", "Incoming voice call"],
        ]);
        expect(worker.shown[0].renotify).toBe(true);
        await worker.press();
        expect(worker.opened).toEqual(["/chat/room-1"]);
        expect(worker.shown).toHaveLength(2);
    });

    it("shows the photo cut to a square, or the first letter in the color of the name", async () => {
        const worker = startWorker();
        await worker.push(chatMessage("Hi"));
        expect(drawnIn(worker.shown[0].icon)).toEqual([from.picture, -96, 0, 384, 192]);
        for (const picture of [undefined, "https://pictures.test/gone.png"]) {
            await worker.push(chatMessage("Hi", { at: 2 }, { from: { name: "ben", picture } }));
            expect(drawnIn(worker.shown[0].icon)).toEqual(["#c6005c", "#fb64b6", "B"]);
        }
        // Where this file may not read it, the browser still can.
        const picture = "https://pictures.test/private.png";
        await worker.push(chatMessage("Hi", { at: 2 }, { from: { name: "Ben", picture } }));
        expect(worker.shown[0].icon).toBe(picture);
        await worker.push(chatMessage("Hi", { at: 3 }, { from: undefined }));
        expect(worker.shown[0].icon).toBe("/icon-192.png");
    });

    it("comes without the picture when drawing it takes forever or the browser refuses it", async () => {
        vi.useFakeTimers();
        const worker = startWorker();
        worker.push(chatMessage("Hi", {}, { from: { name: "Ben", picture: "https://pictures.test/never.png" } }));
        await vi.advanceTimersByTimeAsync(3_000);
        expect(worker.shown).toEqual([]);
        await vi.advanceTimersByTimeAsync(2_000);
        expect(worker.shown).toMatchObject([{ body: "Hi", icon: "https://pictures.test/never.png" }]);
        vi.useRealTimers();

        worker.refuses = (icon) => !!icon;
        await worker.push(chatMessage("Are you there?", { at: 2 }));
        expect(worker.shown).toMatchObject([{ title: "Ben Roy", body: "Are you there?", icon: undefined, tag: "chat-room-1" }]);
    });

    it("changes without a sound, unless it was put away", async () => {
        const worker = startWorker();
        await worker.push(chatMessage("Secnd\nFirst", { count: "2" }));
        await worker.push(chatMessage("Second\nFirst", { count: "2", event: "changed", at: 2 }));
        expect(worker.shown).toMatchObject([{ body: "Second\nFirst", renotify: false }]);
        worker.shown[0].close();
        await worker.push(chatMessage("First", { event: "changed", at: 3 }));
        expect(worker.shown).toEqual([]);
    });

    it("isn't replaced by an older one that comes late", async () => {
        const worker = startWorker();
        await worker.push(chatMessage("New\nOld", { count: "2", at: 2 }));
        await worker.push(chatMessage("Old", { at: 1 }));
        expect(worker.shown).toMatchObject([{ body: "New\nOld" }]);
    });

    it("goes away when the chat was read elsewhere, and leaves the others", async () => {
        const worker = startWorker();
        await worker.push(chatMessage("Hi"));
        await worker.push(chatMessage("Hello", { id: "room-2" }));
        await worker.push({ url: "/", chat: { id: "room-1", event: "read" }, call: { id: "chat-room-1", event: "over" } });
        expect(worker.shown.map(({ body }) => body)).toEqual(["Hello"]);
    });

    it("has only the new message on an iPhone, which keeps the older ones beside it", async () => {
        const iPhone = startWorker(IPHONE);
        await iPhone.push(chatMessage("Are you there?\nHi", { count: "2" }));
        expect(iPhone.shown).toMatchObject([{ title: "Ben Roy (2)", body: "Are you there?" }]);
    });
});

it("other news stands side by side, with the picture of who caused it", async () => {
    const worker = startWorker();
    await worker.push({ title: "DevChat", body: "You have a new task", url: "/project/1", from: { name: "Ben" } });
    await worker.push({ title: "DevChat", body: "You have a task due today", url: "/personal-tasks" });
    expect(worker.shown.map(({ body }) => body)).toEqual(["You have a new task", "You have a task due today"]);
    expect(drawnIn(worker.shown[0].icon)).toContain("B");
    expect(worker.shown[1].icon).toBe("/icon-192.png");
});
