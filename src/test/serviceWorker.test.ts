import { beforeEach, describe, expect, it, vi } from "vitest";
import source from "../../public/sw.js?raw";

interface Shown {
    title: string;
    tag?: string;
    body?: string;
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
                const notification: Shown = { title, ...options, close: () => remove(notification) };
                worker.shown = [...worker.shown.filter(({ tag }) => tag !== options.tag), notification];
                worker.alerts += 1;
            },
            getNotifications: async ({ tag }: { tag: string }) => worker.shown.filter((item) => item.tag === tag),
        },
    };
    const clients = { claim: () => {}, matchAll: async () => worker.pages, openWindow: (url: string) => worker.opened.push(url) };
    const fetch = async (url: string, { body }: { body: string }) => worker.requests.push({ url, body: JSON.parse(body) });
    new Function("self", "clients", "fetch", source)(self, clients, fetch);
    return worker;
};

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

it("other notifications replace each other, but never a call", async () => {
    const worker = startWorker();
    await worker.push({ title: "Ben Roy", body: "Hi", url: "/chat/room-1" });
    await worker.push({ ...ring, call: { ...call, event: "missed" } });
    await worker.push({ title: "Cara", body: "Hello", url: "/chat/room-2" });
    expect(worker.shown.map(({ title }) => title)).toEqual(["Ben Roy", "Cara"]);
});
