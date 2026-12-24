import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { me, renderApp, signIn } from "../test/helpers";
import { API, server } from "../test/server";
import { fakeSocket } from "../test/socket";

signIn();
const { UsersInChatProvider } = await import("./chatListContext");
const { SocketBaseProvider } = await import("./SocketBaseContext");
const { CallProvider, useCall } = await import("./CallContext");
const { default: CallOverlay } = await import("../components/call/CallOverlay");

const ben = { _id: "u-ben", firstName: "Ben", lastName: "Roy", email: "ben@example.com" };

// The browser's part of a call. The test decides what happens to the connection.
class FakeConnection {
    static last: FakeConnection;
    connectionState = "new";
    localDescription = { type: "offer", sdp: "v=0" };
    onconnectionstatechange: (() => void) | null = null;
    constructor() {
        FakeConnection.last = this;
    }
    addTrack() {}
    close() {}
    createOffer = async () => this.localDescription;
    createAnswer = async () => this.localDescription;
    setLocalDescription = async () => {};
    setRemoteDescription = async () => {};
    addIceCandidate = async () => {};
    becomes(state: string) {
        this.connectionState = state;
        act(() => this.onconnectionstatechange?.());
    }
}

const CallButton = () => {
    const { startCall } = useCall();
    return <button onClick={() => startCall(ben, "room-1")}>Call Ben</button>;
};

describe("a call", () => {
    let saved: Record<string, unknown>[];
    const sent = (event: string) => fakeSocket.sent.filter((item) => item.event === event).map((item) => item.data as { callId: string });

    beforeEach(() => {
        signIn();
        saved = [];
        vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
        vi.stubGlobal("RTCPeerConnection", FakeConnection);
        vi.stubGlobal("RTCSessionDescription", class {});
        Object.defineProperty(navigator, "mediaDevices", {
            configurable: true,
            value: { getUserMedia: async () => ({ getTracks: () => [], getAudioTracks: () => [] }) },
        });
        server.use(
            http.get(`${API}/call/ice-servers`, () => HttpResponse.json({ iceServers: [] })),
            http.post(`${API}/call/call-log`, async ({ request }) => {
                saved.push((await request.json()) as Record<string, unknown>);
                return HttpResponse.json({ callLog: { roomId: "room-1" } }, { status: 201 });
            })
        );
        renderApp(
            <UsersInChatProvider>
                <SocketBaseProvider>
                    <CallProvider>
                        <CallOverlay />
                        <CallButton />
                    </CallProvider>
                </SocketBaseProvider>
            </UsersInChatProvider>
        );
    });
    afterEach(() => void vi.useRealTimers());

    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    const click = (name: string | RegExp) => userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole("button", { name }));

    const callBen = async () => {
        await click("Call Ben");
        await waitFor(() => expect(sent("call:invite")).toHaveLength(1));
        const [{ callId }] = sent("call:invite");
        fakeSocket.receive("call:accept", { callId });
        await waitFor(() => expect(sent("webrtc:offer")).toHaveLength(1));
        FakeConnection.last.becomes("connected");
        return callId;
    };
    const ring = () => fakeSocket.receive("call:invite", { from: "u-ben", roomId: "room-1", callId: "c-in", kind: "audio" });

    it("is saved once, as outgoing, with its length", async () => {
        const callId = await callBen();
        await pass(65_000);
        await click("End call");
        await waitFor(() => expect(saved).toHaveLength(1));
        expect(saved[0]).toMatchObject({ callId, callerId: me.id, peerId: "u-ben", direction: "outgoing", status: "connected", endedBy: "self" });
        expect(saved[0].durationSec).toBeGreaterThanOrEqual(65);
        expect(saved[0].durationSec).toBeLessThan(75);

        // What still arrives about it changes nothing.
        fakeSocket.receive("call:end", { callId });
        await pass(100);
        expect(saved).toHaveLength(1);
    });

    it("is saved as incoming by the person who was called", async () => {
        ring();
        await click("Accept call");
        await waitFor(() => expect(sent("call:accept")).toHaveLength(1));
        FakeConnection.last.becomes("connected");
        await pass(10_000);
        fakeSocket.receive("call:end", { callId: "c-in" });
        await waitFor(() => expect(saved).toHaveLength(1));
        expect(saved[0]).toMatchObject({ callerId: "u-ben", peerId: me.id, direction: "incoming", status: "connected", endedBy: "peer" });
        expect(saved[0].durationSec).toBeGreaterThanOrEqual(10);
    });

    it("is saved as declined or missed when nobody answered", async () => {
        ring();
        await click("Decline call");
        await waitFor(() => expect(saved[0]).toMatchObject({ status: "declined", callerId: "u-ben" }));
        expect(saved[0].durationSec).toBeUndefined();
        ring();
        fakeSocket.receive("call:missed", { callId: "c-in" });
        await waitFor(() => expect(saved[1]).toMatchObject({ status: "missed" }));
    });

    it("survives a short loss of connection, and ends after ten seconds", async () => {
        await callBen();
        FakeConnection.last.becomes("disconnected");
        screen.getByText("Reconnecting...");
        await pass(5_000);
        FakeConnection.last.becomes("connected");
        await pass(15_000);
        expect(sent("call:end")).toHaveLength(0);
        screen.getByText(/^Connected/);

        FakeConnection.last.becomes("disconnected");
        await pass(11_000);
        expect(sent("call:end")).toHaveLength(1);
        screen.getByText(/Connection lost/);
        await waitFor(() => expect(saved).toHaveLength(1));
    });

    it("stops ringing here when another tab took it", async () => {
        ring();
        screen.getByText("Incoming call");
        fakeSocket.receive("call:handled", { callId: "c-in" });
        expect(screen.queryByText("Incoming call")).toBeNull();
        await pass(100);
        expect(saved).toHaveLength(0);
    });

    it("hangs up when the page is closed", async () => {
        const callId = await callBen();
        window.dispatchEvent(new Event("pagehide"));
        expect(sent("call:end")).toEqual([{ toUserId: "u-ben", callId }]);
    });
});
