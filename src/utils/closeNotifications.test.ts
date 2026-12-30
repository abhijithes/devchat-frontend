import { afterEach, expect, it, vi } from "vitest";
import { closeNotifications } from "./pushNotifications";

afterEach(() => void Reflect.deleteProperty(navigator, "serviceWorker"));

it("opening a chat takes only its own notification away, and logging out takes all", async () => {
    const shown = ["chat-1", "chat-2", undefined].map((tag) => ({ tag, close: vi.fn() }));
    const getNotifications = async (filter?: { tag: string }) => shown.filter(({ tag }) => !filter || tag === filter.tag);
    const value = { getRegistration: async () => ({ getNotifications }) };
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value });

    await closeNotifications("1");
    expect(shown.map(({ close }) => close.mock.calls.length)).toEqual([1, 0, 0]);
    await closeNotifications();
    expect(shown.map(({ close }) => close.mock.calls.length)).toEqual([2, 1, 1]);
});

it("does nothing in a browser without notifications", async () => {
    await expect(closeNotifications("1")).resolves.toBeUndefined();
});
