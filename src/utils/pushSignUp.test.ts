import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signIn } from "../test/helpers";
import { subscribeToPush } from "./pushNotifications";
import { RENEW_MS, RETRY_MS, usePushSetup } from "./usePushSetup";

vi.mock("./pushNotifications", () => ({
    canAskWithoutPress: () => true,
    isPushSupported: () => true,
    registerServiceWorker: vi.fn(async () => null),
    requestPermission: vi.fn(async () => "granted"),
    subscribeToPush: vi.fn(),
}));

const signUp = vi.mocked(subscribeToPush);
const comeBack = async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
};

describe("signing up for notifications", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal("Notification", { permission: "granted" });
        signUp.mockReset().mockResolvedValue(true);
        return () => void vi.useRealTimers();
    });

    it("is tried again until it works, less and less often", async () => {
        signIn();
        signUp.mockResolvedValue(false);
        renderHook(() => usePushSetup());
        await vi.advanceTimersByTimeAsync(0);
        expect(signUp).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(RETRY_MS);
        expect(signUp).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(RETRY_MS);
        expect(signUp).toHaveBeenCalledTimes(2);
        signUp.mockResolvedValue(true);
        await vi.advanceTimersByTimeAsync(RETRY_MS);
        expect(signUp).toHaveBeenCalledTimes(3);
        await vi.advanceTimersByTimeAsync(RENEW_MS);
        expect(signUp).toHaveBeenCalledTimes(3);
    });

    it("is repeated when someone comes back much later, or with another account", async () => {
        signIn();
        renderHook(() => usePushSetup());
        await comeBack();
        expect(signUp).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(RENEW_MS);
        await comeBack();
        expect(signUp).toHaveBeenCalledTimes(2);
        localStorage.setItem("token", "token-of-someone-else");
        await comeBack();
        expect(signUp).toHaveBeenCalledTimes(3);
    });

    it("waits for a login", async () => {
        renderHook(() => usePushSetup());
        await vi.advanceTimersByTimeAsync(5_000);
        expect(signUp).not.toHaveBeenCalled();
        signIn();
        await vi.advanceTimersByTimeAsync(2_000);
        expect(signUp).toHaveBeenCalledTimes(1);
    });

    it("respects a no, until it is allowed after all", async () => {
        signIn();
        vi.stubGlobal("Notification", { permission: "denied" });
        renderHook(() => usePushSetup());
        await vi.advanceTimersByTimeAsync(RENEW_MS);
        expect(signUp).not.toHaveBeenCalled();
        vi.stubGlobal("Notification", { permission: "granted" });
        await comeBack();
        expect(signUp).toHaveBeenCalledTimes(1);
    });
});
