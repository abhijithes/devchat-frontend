import { act, cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { me, renderApp, signIn } from "../test/helpers";
import { API, server } from "../test/server";
import { fakeSocket } from "../test/socket";
import type { ChatsListType } from "../types/chat";
import type { SoundEvents } from "./call/sound";

// Stands in for LiveKit. The test decides who is in the call.
const liveKit = vi.hoisted(() => ({
    events: undefined as SoundEvents | undefined,
    joined: [] as { url: string; token: string }[],
    muted: [] as boolean[],
    closed: 0,
}));
vi.mock("./call/liveKitSound", () => ({
    joinLiveKit: async (access: { url: string; token: string }, _microphone: MediaStream, events: SoundEvents) => {
        liveKit.events = events;
        liveKit.joined.push(access);
        events.onChange({ isConnected: true, people: [], amISpeaking: false });
        return { setMuted: (isMuted: boolean) => liveKit.muted.push(isMuted), play: () => {}, close: () => (liveKit.closed += 1) };
    },
}));

// Stands in for the recording of this person's microphone.
const listening = vi.hoisted(() => ({
    isPossible: true,
    running: 0,
    say: (() => {}) as (words: string) => void,
}));
vi.mock("./call/listener", () => ({
    canListen: () => listening.isPossible,
    Listener: class {
        constructor(_findMicrophone: unknown, onPiece: (piece: { sound: Blob; startedAt: number }) => void) {
            listening.say = (words) => onPiece({ sound: new Blob([words], { type: "audio/webm" }), startedAt: performance.now() - 2000 });
        }
        start = async () => void (listening.running += 1);
        stop = () => void (listening.running -= 1);
    },
}));

signIn();
const { UsersInChatProvider } = await import("./chatListContext");
const { SocketBaseProvider } = await import("./SocketBaseContext");
const { CallProvider, useCall } = await import("./CallContext");
const { default: CallOverlay } = await import("../components/call/CallOverlay");
const { default: GroupCallBar } = await import("../components/call/GroupCallBar");
const { default: BoardCall } = await import("../components/board/BoardCall");
const { setBoardShown } = await import("../components/board/boardShown");

const access = { provider: "livekit", url: "wss://calls.test", token: "pass" };
const speaker = (id: string, more = {}) => ({ id, isMuted: false, isSpeaking: false, ...more });
const inCall = (...people: ReturnType<typeof speaker>[]) =>
    act(() => liveKit.events?.onChange({ isConnected: true, people, amISpeaking: false }));

const ben = { _id: "u-ben", firstName: "Ben", lastName: "Roy", email: "ben@example.com" };

// The browser's part of a call. The test decides what happens to the connection.
class FakeConnection {
    static last: FakeConnection;
    offers: (RTCOfferOptions | undefined)[] = [];
    connectionState = "new";
    localDescription = { type: "offer", sdp: "v=0" };
    onconnectionstatechange: (() => void) | null = null;
    constructor() {
        FakeConnection.last = this;
    }
    addTrack() {}
    close() {}
    createOffer = async (options?: RTCOfferOptions) => {
        this.offers.push(options);
        return this.localDescription;
    };
    createAnswer = async () => this.localDescription;
    setLocalDescription = async () => {};
    setRemoteDescription = async () => {};
    addIceCandidate = async () => {};
    becomes(state: string) {
        this.connectionState = state;
        act(() => this.onconnectionstatechange?.());
    }
}

const asha = { _id: me.id, firstName: "Asha", email: me.email };
const cara = { _id: "u-cara", firstName: "Cara", email: "cara@example.com" };
const team: ChatsListType = {
    roomId: "room-g", type: "group", name: "Team", user: ben, allMembers: [ben, cara, asha], unreadCount: 0, hasUnread: false,
};

const CallButtons = () => {
    const { startCall, joinGroupCall } = useCall();
    return (
        <>
            <button onClick={() => startCall(ben, "room-1")}>Call Ben</button>
            <button onClick={() => joinGroupCall(team)}>Call the team</button>
            <GroupCallBar chat={team} />
        </>
    );
};

const Address = () => {
    const { pathname, search } = useLocation();
    return <p data-testid="address">{pathname + search}</p>;
};

describe("calls", () => {
    let saved: Record<string, unknown>[];
    /** What the server answers when an app asks how the sound travels. */
    let sound: () => Response;
    const sent = (event: string) => fakeSocket.sent.filter((item) => item.event === event).map((item) => item.data as { callId: string });

    const show = (path?: string) =>
        renderApp(
            <UsersInChatProvider>
                <SocketBaseProvider>
                    <CallProvider>
                        <CallOverlay />
                        <CallButtons />
                        <Address />
                    </CallProvider>
                </SocketBaseProvider>
            </UsersInChatProvider>,
            path,
        );

    beforeEach(() => {
        signIn();
        saved = [];
        sound = () => HttpResponse.json({ access: null });
        Object.assign(liveKit, { events: undefined, joined: [], muted: [], closed: 0 });
        vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
        vi.stubGlobal("RTCPeerConnection", FakeConnection);
        vi.stubGlobal("RTCSessionDescription", class {});
        Object.defineProperty(navigator, "mediaDevices", {
            configurable: true,
            value: { getUserMedia: async () => ({ getTracks: () => [], getAudioTracks: () => [] }) },
        });
        server.use(
            http.get(`${API}/call/ice-servers`, () => HttpResponse.json({ iceServers: [] })),
            http.post(`${API}/call/sound/:id`, () => sound()),
            http.get(`${API}/chat/chat-list`, () =>
                HttpResponse.json({ chats: [{ _id: "room-g", type: "group", name: "Team", members: [ben, cara, asha], unreadCount: 0, hasUnread: false }] })
            ),
            http.post(`${API}/call/call-log`, async ({ request }) => {
                saved.push((await request.json()) as Record<string, unknown>);
                return HttpResponse.json({ callLog: { roomId: "room-1" } }, { status: 201 });
            })
        );
        show();
    });
    afterEach(() => void vi.useRealTimers());

    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    const click = (name: string | RegExp) => userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole("button", { name }));

    const placeCall = async () => {
        await click("Call Ben");
        await waitFor(() => expect(sent("call:invite")).toHaveLength(1));
        const [{ callId }] = sent("call:invite");
        fakeSocket.receive("call:accept", { callId });
        return callId;
    };
    /** Without the call service: the sound goes from browser to browser. */
    const callBen = async () => {
        const callId = await placeCall();
        await waitFor(() => expect(sent("webrtc:offer")).toHaveLength(1));
        FakeConnection.last.becomes("connected");
        return callId;
    };
    /** Answers an incoming call. The server then says so to both sides. */
    const answer = async () => {
        await click("Accept call");
        await waitFor(() => expect(sent("call:accept")).toHaveLength(1));
        fakeSocket.receive("call:accept", { callId: "c-in" });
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
        await answer();
        fakeSocket.receive("webrtc:offer", { callId: "c-in", sdp: { type: "offer", sdp: "v=0" } });
        await waitFor(() => expect(sent("webrtc:answer")).toHaveLength(1));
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

    it("survives a short loss of connection, and ends after twenty seconds", async () => {
        await callBen();
        FakeConnection.last.becomes("disconnected");
        screen.getByText("Reconnecting...");
        await pass(5_000);
        // The side that called looks for a new way, for example over mobile data.
        expect(FakeConnection.last.offers.at(-1)).toEqual({ iceRestart: true });
        expect(sent("webrtc:offer")).toHaveLength(2);
        FakeConnection.last.becomes("connected");
        await pass(25_000);
        expect(sent("call:end")).toHaveLength(0);
        screen.getByText(/^Connected/);

        FakeConnection.last.becomes("disconnected");
        await pass(21_000);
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

    it("goes over the call service when the server has one", async () => {
        sound = () => HttpResponse.json({ access });
        const callId = await placeCall();
        await waitFor(() => expect(liveKit.joined).toEqual([access]));
        screen.getByText("Connecting...");
        inCall(speaker("u-ben"));
        screen.getByText(/^Connected/);
        expect(sent("webrtc:offer")).toHaveLength(0);

        await click("Mute microphone");
        expect(liveKit.muted.at(-1)).toBe(true);

        await click("End call");
        expect(liveKit.closed).toBe(1);
        expect(sent("call:end")).toEqual([{ toUserId: "u-ben", callId }]);
        await waitFor(() => expect(saved[0]).toMatchObject({ status: "connected" }));
    });

    it("never waits without an end", async () => {
        await click("Call Ben");
        await waitFor(() => expect(sent("call:invite")).toHaveLength(1));
        await pass(56_000);
        screen.getByText("No answer.");
        expect(sent("call:cancel")).toHaveLength(1);
        // The screen goes by itself.
        await pass(4_000);
        expect(screen.queryByRole("dialog")).toBeNull();

        ring();
        await answer();
        await pass(26_000);
        screen.getByText(/Could not connect/);
        expect(sent("call:end")).toHaveLength(1);
    });

    it("says why a call can't be made", async () => {
        await click("Call Ben");
        await waitFor(() => expect(sent("call:invite")).toHaveLength(1));
        fakeSocket.receive("call:refused", { callId: sent("call:invite")[0].callId, reason: "too-soon" });
        screen.getByText("Please wait a moment before you call again.");
    });

    it("moves into the bar of a whiteboard, and stays small afterwards", async () => {
        await callBen();
        await click("Open the whiteboard");
        expect(screen.getByTestId("address").textContent).toBe("/chat/room-1?board=latest");
        act(() => setBoardShown(true));
        expect(screen.queryByRole("region", { name: "Running call" })).toBeNull();
        act(() => setBoardShown(false));
        screen.getByRole("region", { name: "Running call" });
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("can be muted and ended on a whiteboard", async () => {
        cleanup();
        renderApp(
            <UsersInChatProvider>
                <SocketBaseProvider>
                    <CallProvider>
                        <CallButtons />
                        <BoardCall chat={{ ...team, roomId: "room-1", type: "private" }} />
                    </CallProvider>
                </SocketBaseProvider>
            </UsersInChatProvider>,
        );
        screen.getByRole("button", { name: "Start voice call" });
        await callBen();
        screen.getByRole("region", { name: "Call with Ben Roy" });
        await click("Mute microphone");
        screen.getByRole("button", { name: "Unmute microphone" });
        await click("End call");
        expect(sent("call:end")).toHaveLength(1);
    });

    it("tells the server after a lost connection that this tab still has the call", async () => {
        const callId = await callBen();
        fakeSocket.receive("connect");
        expect(sent("call:attach")).toEqual([{ callId }]);
        fakeSocket.receive("call:moved", { callId });
        screen.getByText("This call goes on in your other tab.");
    });

    describe("opened from a notification", () => {
        /** As in a page that was opened by pressing it. */
        const open = (path: string) => {
            cleanup();
            fakeSocket.reset();
            show(path);
            fakeSocket.receive("connect");
        };
        const address = () => screen.getByTestId("address").textContent;

        it("ring here, or are answered at once", async () => {
            open("/chat/room-1?call=c-in");
            expect(sent("call:ready").at(-1)).toEqual({ callId: "c-in" });
            ring();
            screen.getByText("Incoming call");
            expect(address()).toBe("/chat/room-1");
            expect(sent("call:accept")).toHaveLength(0);

            open("/chat/room-1?call=c-in&answer=1");
            ring();
            await waitFor(() => expect(sent("call:accept")).toHaveLength(1));
            expect(address()).toBe("/chat/room-1");
        });

        it("say so when they are over", async () => {
            open("/chat/room-1?call=c-old&answer=1");
            fakeSocket.receive("call:over", { callId: "c-old" });
            screen.getByText("That call has already ended.");
            expect(address()).toBe("/chat/room-1");
            // A new call isn't answered by itself.
            ring();
            await pass(100);
            expect(sent("call:accept")).toHaveLength(0);
        });

        it("join the call of a group", async () => {
            const call = { callId: "g-1", roomId: "room-g", startedBy: "u-ben", startedAt: new Date().toISOString(), people: ["u-ben"] };
            server.use(
                http.get(`${API}/call/groups`, () => HttpResponse.json({ calls: [call] })),
                http.post(`${API}/call/groups/room-g/join`, () => HttpResponse.json({ call, access })),
            );
            open("/chat/room-g?call=g-1&answer=1");
            await waitFor(() => expect(liveKit.joined).toHaveLength(1));
            await screen.findByRole("dialog", { name: "Group call in Team" });
            expect(address()).toBe("/chat/room-g");
        });
    });

    it("can be made small, and large again", async () => {
        await callBen();
        await click("Make the call small");
        expect(screen.queryByRole("dialog")).toBeNull();
        screen.getByRole("region", { name: "Running call" });
        await click("Make the call large");
        screen.getByRole("dialog", { name: "Call with Ben Roy" });
    });

    describe("in a group", () => {
        const call = (...people: string[]) => ({ callId: "g-1", roomId: "room-g", startedBy: "u-ben", startedAt: new Date().toISOString(), people });
        const state = (now: object | null) => {
            server.use(http.get(`${API}/call/groups`, () => HttpResponse.json({ calls: now ? [now] : [] })));
            fakeSocket.receive("call:group", { roomId: "room-g", call: now });
        };
        const serverLetsIn = () =>
            server.use(http.post(`${API}/call/groups/room-g/join`, () => HttpResponse.json({ call: call("u-ben", me.id), access })));

        it("shows who is there, who is muted and who speaks, until this person leaves", async () => {
            serverLetsIn();
            await click("Call the team");
            await screen.findByText("Waiting for others to join");
            expect(sent("call:attach")).toEqual([{ callId: "g-1" }]);

            inCall(speaker("u-ben"), speaker("u-cara", { isMuted: true }));
            // Each with the first letter of the name as the picture
            expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["YYou", "BBen", "CCara"]);
            expect(screen.getAllByLabelText("Muted")).toHaveLength(1);

            await click("Leave call");
            expect(sent("call:leave")).toEqual([{ callId: "g-1" }]);
            expect(liveKit.closed).toBe(1);
            expect(screen.queryByRole("dialog")).toBeNull();
            // The server saves these.
            await pass(100);
            expect(saved).toHaveLength(0);
        });

        it("rings, and can be declined or joined later", async () => {
            // The names come with the chat list, which may still be loading.
            fakeSocket.receive("call:group-ring", { callId: "g-1", roomId: "room-g", from: "u-ben" });
            state(call("u-ben"));
            await screen.findByRole("dialog", { name: "Group call in Team" });
            screen.getByText("Ben Roy started a group call");
            await click("Decline call");
            expect(sent("call:quiet")).toEqual([{ callId: "g-1" }]);

            state(call("u-ben", "u-cara"));
            await screen.findByText("Ben and Cara");
            serverLetsIn();
            await click("Join");
            await waitFor(() => expect(liveKit.joined).toHaveLength(1));
            expect(screen.queryByText("Ben and Cara")).toBeNull();

            fakeSocket.receive("call:end", { callId: "g-1" });
            screen.getByText("The call has ended.");
            state(null);
            await pass(4_000);
            expect(screen.queryByRole("button", { name: "Join" })).toBeNull();
        });

        describe("with notes", () => {
            const notes = (state: string, more = {}) =>
                fakeSocket.receive("notes:state", { callId: "g-1", state, askedBy: "u-ben", waitingFor: [], hasStarted: false, ...more });
            let pieces: { url: URL; type: string | null }[];

            beforeEach(async () => {
                Object.assign(listening, { isPossible: true, running: 0 });
                pieces = [];
                server.use(
                    http.post(`${API}/call/notes/g-1/sound`, ({ request }) => {
                        pieces.push({ url: new URL(request.url), type: request.headers.get("content-type") });
                        return new HttpResponse(null, { status: 204 });
                    })
                );
                serverLetsIn();
                await click("Call the team");
                await screen.findByText("Waiting for others to join");
                inCall(speaker("u-ben"));
            });

            it("asks everyone, after saying what that means", async () => {
                await click("Take notes");
                screen.getByText(/Sarvam, a speech service/);
                expect(sent("notes:ask")).toHaveLength(0);
                await click("Ask everyone");
                expect(sent("notes:ask")).toEqual([{ callId: "g-1" }]);

                notes("asking", { askedBy: me.id, waitingFor: ["u-ben"] });
                screen.getByText("Waiting for Ben to agree");
                expect(listening.running).toBe(0);
                notes("on", { askedBy: me.id });
                screen.getByText("Notes are being taken");
                expect(listening.running).toBe(1);
            });

            it("says when they aren't set up", async () => {
                fakeSocket.answers.set("notes:ask", () => ({ error: "not-set-up" }));
                await click("Take notes");
                await click("Ask everyone");
                await screen.findByText("Call notes aren't set up yet.");
            });

            it("listens only after this person agreed, and sends what they say", async () => {
                notes("asking", { waitingFor: [me.id] });
                screen.getByText("Ben wants to take notes. Everyone in the call has to agree.");
                await click("Agree");
                expect(sent("notes:answer")).toEqual([{ callId: "g-1", agrees: true }]);
                expect(listening.running).toBe(0);

                notes("on");
                expect(screen.queryByRole("alertdialog")).toBeNull();
                act(() => listening.say("Hello"));
                await waitFor(() => expect(pieces).toHaveLength(1));
                expect(pieces[0].type).toBe("audio/webm");
                expect(Number(pieces[0].url.searchParams.get("ago"))).toBeGreaterThanOrEqual(2);
                expect(pieces[0].url.searchParams.get("key")).toBeTruthy();

                // Someone joined, so everyone waits for that answer.
                notes("asking", { waitingFor: ["u-cara"], hasStarted: true });
                screen.getByText("Notes wait for Cara to agree");
                expect(listening.running).toBe(0);
            });

            it("can be refused, and stopped by anyone", async () => {
                notes("asking", { waitingFor: [me.id] });
                await click("No, thanks");
                expect(sent("notes:answer")).toEqual([{ callId: "g-1", agrees: false }]);
                notes("off", { reason: "declined" });
                screen.getByText("Notes stay off, because not everyone agreed.");

                notes("on");
                await click("Stop taking notes");
                expect(sent("notes:stop")).toEqual([{ callId: "g-1" }]);
                notes("off", { reason: "stopped", by: "u-ben" });
                screen.getByText("Ben stopped the notes.");
                expect(listening.running).toBe(0);
            });

            it("end with the call", async () => {
                notes("on");
                await click("Leave call");
                expect(listening.running).toBe(0);
            });

            it("aren't offered by a browser that can't listen, which still can say no", async () => {
                listening.isPossible = false;
                notes("asking", { waitingFor: [me.id] });
                expect(screen.queryByRole("button", { name: "Agree" })).toBeNull();
                await click("OK");
                expect(sent("notes:answer")).toEqual([{ callId: "g-1", agrees: false }]);
                notes("off");
                expect(screen.queryByRole("button", { name: "Take notes" })).toBeNull();
            });

            it("ask on top of a whiteboard too, and ignore other calls", async () => {
                act(() => setBoardShown(true));
                notes("asking", { callId: "g-2", waitingFor: [me.id] });
                expect(screen.queryByRole("alertdialog")).toBeNull();
                notes("asking", { waitingFor: [me.id] });
                screen.getByRole("alertdialog");
                act(() => setBoardShown(false));
            });
        });

        it("says plainly when group calls aren't set up", async () => {
            server.use(
                http.post(`${API}/call/groups/room-g/join`, () =>
                    HttpResponse.json({ message: "Group calls aren't set up yet." }, { status: 503 })
                )
            );
            await click("Call the team");
            await screen.findByText("Group calls aren't set up yet.");
            expect(liveKit.joined).toHaveLength(0);
        });
    });
});
