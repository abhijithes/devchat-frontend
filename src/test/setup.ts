import { cleanup, configure } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, vi } from "vitest";
import { server } from "./server";
import { fakeSocket } from "./socket";

// The live connection is replaced by one that tests drive themselves.
vi.mock("socket.io-client", () => ({ io: () => fakeSocket }));

// Pages load when they are opened, which takes longer than the usual second on a busy machine.
configure({ asyncUtilTimeout: 5000 });

// A request that no test prepared fails, so nothing goes out unnoticed.
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));

// Browser parts that jsdom doesn't have
beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue();
    vi.spyOn(console, "log").mockReturnValue();
    Element.prototype.scrollIntoView = () => {};
    vi.stubGlobal(
        "ResizeObserver",
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
    );
});

afterEach(() => {
    cleanup();
    server.resetHandlers();
    fakeSocket.reset();
    localStorage.clear();
    vi.unstubAllGlobals();
});

afterAll(() => server.close());
