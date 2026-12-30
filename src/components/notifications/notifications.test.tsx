import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import NotificationOffer from "./NotificationOffer";
import NotificationSetting from "./NotificationSetting";

const KEY = "AQID";
const subscriptionFor = (bytes: number[]) => ({
    options: { applicationServerKey: new Uint8Array(bytes).buffer },
    unsubscribe: vi.fn(async () => true),
    toJSON: () => ({ endpoint: "https://push.test/1", keys: { p256dh: "k", auth: "k" } }),
});

describe("notifications on this device", () => {
    let current: ReturnType<typeof subscriptionFor> | null;
    let answer: NotificationPermission;
    let saved: unknown[];
    const register = vi.fn();

    beforeEach(() => {
        signIn();
        current = null;
        answer = "granted";
        saved = [];
        const notification = { permission: "default", requestPermission: async () => (notification.permission = answer) };
        const registration = {
            pushManager: { getSubscription: async () => current, subscribe: async () => (current = subscriptionFor([1, 2, 3])) },
        };
        register.mockReset().mockResolvedValue(registration);
        vi.stubGlobal("Notification", notification);
        vi.stubGlobal("PushManager", class {});
        Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { register, ready: Promise.resolve(registration) } });
        server.use(
            http.get(`${API}/users/push/key`, () => HttpResponse.json({ key: KEY })),
            http.post(`${API}/users/push/subscribe`, async ({ request }) => {
                saved.push(await request.json());
                return HttpResponse.json({}, { status: 201 });
            }),
        );
        return () => void Reflect.deleteProperty(navigator, "serviceWorker");
    });

    it("are offered until they are on, and the worker hears where the server is", async () => {
        // From another server or an older key: nothing would arrive with it.
        const old = subscriptionFor([9]);
        current = old;
        renderApp(<><NotificationOffer /><NotificationSetting /></>);
        await userEvent.click(screen.getByRole("button", { name: "Turn on" }));
        await waitFor(() => expect(saved).toHaveLength(1));
        expect(old.unsubscribe).toHaveBeenCalled();
        expect(register).toHaveBeenCalledWith(`/sw.js?api=${encodeURIComponent(API)}`, { scope: "/" });
        expect(screen.queryByRole("button", { name: "Turn on" })).toBeNull();
        screen.getByText(/^On for this device/);
    });

    it("stay in the settings after a no", async () => {
        renderApp(<><NotificationOffer /><NotificationSetting /></>);
        await userEvent.click(screen.getByRole("button", { name: "Not now" }));
        expect(screen.queryByRole("region", { name: "Notifications" })).toBeNull();
        answer = "denied";
        await userEvent.click(screen.getByRole("button", { name: "Turn on notifications" }));
        await screen.findByText(/^Blocked for this device/);
    });

    it("say so when the server sends none", async () => {
        server.use(http.get(`${API}/users/push/key`, () => HttpResponse.json({ key: null })));
        renderApp(<NotificationOffer />);
        await userEvent.click(screen.getByRole("button", { name: "Turn on" }));
        await screen.findByText(/couldn't be turned on/);
    });
});
