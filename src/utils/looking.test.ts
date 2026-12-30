import { beforeEach, describe, expect, it, vi } from "vitest";
import { IDLE_MS, isLeftToPhone, isLooking, ownPushAddress, watchLooking } from "./looking";

const show = (state: DocumentVisibilityState) => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
    document.dispatchEvent(new Event("visibilitychange"));
};
const touch = () => window.dispatchEvent(new Event("pointermove"));

describe("someone looks at DevChat", () => {
    let changes: boolean[];

    beforeEach(() => {
        vi.useFakeTimers();
        show("visible");
        changes = [];
        const stop = watchLooking((isLooking) => changes.push(isLooking));
        return () => {
            stop();
            vi.useRealTimers();
        };
    });

    it("until nobody touched anything for a while, and again after that", () => {
        expect(isLooking()).toBe(true);
        vi.advanceTimersByTime(IDLE_MS - 1);
        touch();
        vi.advanceTimersByTime(IDLE_MS - 1);
        expect(changes).toEqual([]);
        vi.advanceTimersByTime(1);
        expect([isLooking(), changes]).toEqual([false, [false]]);
        touch();
        touch();
        expect([isLooking(), changes]).toEqual([true, [false, true]]);
    });

    it("only while its tab is in view", () => {
        show("hidden");
        touch();
        expect([isLooking(), changes]).toEqual([false, [false]]);
        vi.advanceTimersByTime(10 * IDLE_MS);
        show("visible");
        expect(changes).toEqual([false, true]);
    });

    it("tells everyone who asked, until the last one stops", () => {
        const second = vi.fn();
        const stop = watchLooking(second);
        show("hidden");
        expect(second).toHaveBeenCalledWith(false);
        stop();
        show("visible");
        expect(second).toHaveBeenCalledTimes(1);
        expect(changes).toEqual([false, true]);
    });

    it("and a phone makes its own sound for a message when nobody does", () => {
        vi.stubGlobal("Notification", { permission: "granted" });
        show("hidden");
        expect(isLeftToPhone()).toBe(false);
        vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile");
        expect(isLeftToPhone()).toBe(true);
        show("visible");
        expect(isLeftToPhone()).toBe(false);
        show("hidden");
        vi.stubGlobal("Notification", { permission: "default" });
        expect(isLeftToPhone()).toBe(false);
    });
});

it("only a computer asks to be left out of the push messages", async () => {
    expect(await ownPushAddress()).toBeUndefined();
    const pushManager = { getSubscription: async () => ({ endpoint: "https://push.test/1" }) };
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { getRegistration: async () => ({ pushManager }) } });
    expect(await ownPushAddress()).toBe("https://push.test/1");
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile");
    expect(await ownPushAddress()).toBeUndefined();
    Reflect.deleteProperty(navigator, "serviceWorker");
});
