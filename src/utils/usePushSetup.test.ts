import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { signIn } from "../test/helpers";
import { usePushSetup } from "./usePushSetup";

it("does nothing in a browser without notifications, such as Safari on an iPhone", () => {
    signIn();
    vi.stubGlobal("Notification", undefined);
    delete (globalThis as { Notification?: unknown }).Notification;
    expect(() => renderHook(() => usePushSetup())).not.toThrow();
});
