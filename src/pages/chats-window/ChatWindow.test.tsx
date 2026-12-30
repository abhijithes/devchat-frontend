import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { me, renderApp, signIn, stubLocation } from "../../test/helpers";
import { API, server } from "../../test/server";
import { fakeSocket } from "../../test/socket";
import type { ChatsListType } from "../../types/chat";

// Loaded after signing in, because the chat requests read the token when their module loads.
signIn();
const { UsersInChatProvider, useUsersInChat } = await import("../../contexts/chatListContext");
const { SocketBaseProvider } = await import("../../contexts/SocketBaseContext");
const { CallProvider } = await import("../../contexts/CallContext");
const { default: ChatWindow } = await import("./ChatWindow");

const ben = { _id: "u-ben", firstName: "Ben", lastName: "Roy", email: "ben@example.com" };
const chat: ChatsListType = { roomId: "room-1", type: "private", user: ben, allMembers: [ben], unreadCount: 0, hasUnread: false };
const message = (_id: string, text: string, senderId: object = ben) => ({
    _id,
    text,
    senderId,
    roomId: chat.roomId,
    messageType: "text",
    files: [],
    readby: [],
    createdAt: new Date().toISOString(),
});

// Each message also holds a closed AI dialog with the same text, so look only at the bubbles.
const bubble = { selector: ".message *" };

const OpenChat = () => {
    const { setActiveChat } = useUsersInChat();
    useEffect(() => setActiveChat?.(chat), [setActiveChat]);
    return <ChatWindow />;
};

const openChat = async () => {
    renderApp(
        <UsersInChatProvider>
            <SocketBaseProvider>
                <CallProvider>
                    <OpenChat />
                </CallProvider>
            </SocketBaseProvider>
        </UsersInChatProvider>
    );
    await screen.findByText("Hello from Ben", bubble);
};

describe("an open chat", () => {
    let requests: { authorization: string | null; body?: unknown }[];

    beforeEach(() => {
        signIn();
        requests = [];
        server.use(
            http.get(`${API}/message/get-messages/room-1`, ({ request }) => {
                requests.push({ authorization: request.headers.get("Authorization") });
                return HttpResponse.json({ messages: [message("m-1", "Hello from Ben")], nextCursor: null, hasMore: false });
            })
        );
    });

    it("joins the live room and loads the messages as the signed-in user", async () => {
        await openChat();
        expect(fakeSocket.connections).toEqual(["token-of-asha"]);
        expect(fakeSocket.sent).toContainEqual({ event: "join_room", data: "room-1" });
        expect(requests[0].authorization).toBe("Bearer token-of-asha");
    });

    it("tells the server when nobody looks at it, and takes the notification away once someone does", async () => {
        const close = vi.fn();
        const registration = { getNotifications: async () => [{ close }] };
        Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { getRegistration: async () => registration } });
        const show = (state: DocumentVisibilityState) => {
            vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
            document.dispatchEvent(new Event("visibilitychange"));
        };
        const told = () => fakeSocket.sent.filter(({ event }) => event === "looking").map(({ data }) => data);

        await openChat();
        fakeSocket.receive("connect");
        expect(told()).toEqual([{ isLooking: true, endpoint: undefined }]);
        await waitFor(() => expect(close).toHaveBeenCalled());

        show("hidden");
        expect(told()).toHaveLength(2);
        expect(told()[1]).toEqual({ isLooking: false, endpoint: undefined });
        close.mockClear();
        fakeSocket.receive("receive_message", message("m-2", "Are you there?"));
        await screen.findByText("Are you there?", bubble);
        expect(close).not.toHaveBeenCalled();

        show("visible");
        expect(told()).toHaveLength(3);
        await waitFor(() => expect(close).toHaveBeenCalled());
        Reflect.deleteProperty(navigator, "serviceWorker");
    });

    it("connects again with the new token after the password was changed, here or in another tab", async () => {
        await openChat();
        vi.useFakeTimers();
        fakeSocket.receive("disconnect", "transport close");
        fakeSocket.receive("disconnect", "io server disconnect");
        signIn("new-token-of-asha");
        vi.advanceTimersByTime(3000);
        vi.useRealTimers();
        expect(fakeSocket.connections).toEqual(["token-of-asha", "new-token-of-asha"]);
    });

    it("opens the login page when the live connection says that the session is over", async () => {
        const location = stubLocation("/chat/room-1");
        await openChat();
        server.use(
            http.get(`${API}/notifications/`, () =>
                HttpResponse.json({ code: "TOKEN_INVALID", redirectTo: "/login" }, { status: 401 })
            )
        );
        fakeSocket.receive("connect_error", new Error("no internet"));
        fakeSocket.receive("connect_error", Object.assign(new Error("ended"), { data: { code: "TOKEN_INVALID" } }));
        await waitFor(() => expect(location.replace).toHaveBeenCalledWith("http://localhost:3000/login"));
    });

    it("saves a message on the server and shows it", async () => {
        server.use(
            http.post(`${API}/message/create`, async ({ request }) => {
                requests.push({ authorization: request.headers.get("Authorization"), body: await request.json() });
                return HttpResponse.json({ data: message("m-2", "Hi Ben", { ...me, _id: me.id }) }, { status: 201 });
            })
        );
        await openChat();
        await userEvent.type(screen.getByPlaceholderText("Add message..."), "Hi Ben{Enter}");

        await screen.findByText("Hi Ben", bubble);
        await waitFor(() =>
            expect(requests.at(-1)).toEqual({
                authorization: "Bearer token-of-asha",
                body: { roomId: "room-1", text: "Hi Ben", files: [], messageType: "text", clientId: expect.any(String) },
            })
        );
    });

    const type = (text: string) => userEvent.type(screen.getByPlaceholderText("Add message..."), `${text}{Enter}`);
    const bubbleOf = (text: string) => screen.getByText(text, bubble).closest<HTMLElement>(".group")!;

    it("uses the saved message right away, so it can be changed and deleted", async () => {
        const changed: string[] = [];
        server.use(
            http.post(`${API}/message/create`, () =>
                HttpResponse.json({ data: message("m-2", "Hi Ben", { ...me, _id: me.id }) }, { status: 201 })
            ),
            http.patch(`${API}/message/update/:id`, ({ params }) => {
                changed.push(`edit ${params.id}`);
                return HttpResponse.json({});
            }),
            http.delete(`${API}/message/delete/:id`, ({ params }) => {
                changed.push(`delete ${params.id}`);
                return HttpResponse.json({});
            })
        );
        await openChat();
        await type("Hi Ben");
        await waitFor(() => expect(within(bubbleOf("Hi Ben")).getByText("delivered")).toBeTruthy());

        const choose = async (text: string, option: string) => {
            await userEvent.click(within(bubbleOf(text)).getByRole("button", { name: "Message options" }));
            await userEvent.click(screen.getByRole("menuitem", { name: option }));
        };
        await choose("Hi Ben", "Edit");
        await type("!");
        await choose("Hi Ben!", "Delete");
        await userEvent.click(screen.getByRole("button", { name: "Remove" }));
        await waitFor(() => expect(changed).toEqual(["edit m-2", "delete m-2"]));
        expect(screen.queryByText("Hi Ben!", bubble)).toBeNull();
    });

    it("says when a message wasn't sent, keeps it, and sends it again", async () => {
        let works = false;
        server.use(
            http.post(`${API}/message/create`, () =>
                works
                    ? HttpResponse.json({ data: message("m-2", "Hi Ben", { ...me, _id: me.id }) }, { status: 201 })
                    : HttpResponse.error()
            )
        );
        await openChat();
        await type("Hi Ben");
        await screen.findByText(/wasn't sent/);
        expect(within(bubbleOf("Hi Ben")).getByText("not sent")).toBeTruthy();

        // Loading the messages again doesn't drop it.
        fakeSocket.receive("connect");
        fakeSocket.receive("connect");
        await waitFor(() => expect(requests.length).toBeGreaterThan(1));
        expect(screen.getByText("Hi Ben", bubble)).toBeTruthy();

        works = true;
        await userEvent.click(screen.getByRole("button", { name: "Try again" }));
        await waitFor(() => expect(within(bubbleOf("Hi Ben")).getByText("delivered")).toBeTruthy());
        expect(screen.queryByText(/wasn't sent/)).toBeNull();
        expect(screen.getAllByText("Hi Ben", bubble)).toHaveLength(1);
    });

    it("works with a server that doesn't return the saved message yet", async () => {
        let saved = false;
        server.use(
            http.post(`${API}/message/create`, () => {
                saved = true;
                return HttpResponse.json({ success: true }, { status: 201 });
            }),
            http.get(`${API}/message/get-messages/room-1`, () => {
                const messages = [message("m-1", "Hello from Ben")];
                if (saved) messages.push(message("m-2", "Hi Ben", { ...me, _id: me.id }));
                return HttpResponse.json({ messages, nextCursor: null, hasMore: false });
            })
        );
        await openChat();
        await type("Hi Ben");
        await waitFor(() => expect(within(bubbleOf("Hi Ben")).getByText("delivered")).toBeTruthy());
        expect(screen.getAllByText("Hi Ben", bubble)).toHaveLength(1);
        expect(fakeSocket.sent.find(({ event }) => event === "send_message")?.data).toMatchObject({ text: "Hi Ben", roomId: "room-1" });
    });

    it("shows your own messages from another tab, once", async () => {
        await openChat();
        const own = message("m-5", "From my phone", { ...me, _id: me.id });
        fakeSocket.receive("receive_message", own);
        fakeSocket.receive("receive_message", own);
        await screen.findByText("From my phone", bubble);
        expect(screen.getAllByText("From my phone", bubble)).toHaveLength(1);
    });

    it("joins the live room again after a lost connection and loads what was missed", async () => {
        await openChat();
        fakeSocket.receive("connect");
        const joins = () => fakeSocket.sent.filter(({ event, data }) => event === "join_room" && data === "room-1").length;
        const before = [joins(), requests.length];
        fakeSocket.receive("disconnect", "transport close");
        fakeSocket.receive("connect");
        expect(joins()).toBe(before[0] + 1);
        await waitFor(() => expect(requests.length).toBe(before[1] + 1));
    });

    it("lists a call once, from this person's side, and loads older calls", async () => {
        const call = (callId: string, callerId: object, peerId: object, day: number, _id = callId) => ({
            _id,
            callId,
            callerId,
            peerId,
            roomId: "room-1",
            kind: "audio",
            direction: "outgoing",
            status: "connected",
            durationSec: 65,
            startedAt: `2026-01-0${day}T10:00:00Z`,
            endedAt: `2026-01-0${day}T10:02:00Z`,
        });
        const asha = { ...me, _id: me.id };
        const cursors: (string | null)[] = [];
        server.use(
            http.get(`${API}/call/call-log/room-1`, ({ request }) => {
                const cursor = new URL(request.url).searchParams.get("cursor");
                cursors.push(cursor);
                return HttpResponse.json(
                    cursor
                        ? { callLogs: [call("old", asha, ben, 1)], nextCursor: null, hasMore: false }
                        : {
                              callLogs: [call("new", ben, asha, 3), call("new", ben, asha, 3, "second-copy")],
                              nextCursor: "2026-01-03T10:02:00.000Z_new",
                              hasMore: true,
                          }
                );
            })
        );
        await openChat();
        await screen.findByText("Outgoing · Voice call · 1:05");
        expect(screen.getAllByText("Incoming · Voice call · 1:05")).toHaveLength(1);
        expect(cursors).toEqual(["", "2026-01-03T10:02:00.000Z_new"]);
    });

    it("can't be written to when the other person has removed their account", async () => {
        chat.user = { ...ben, removed: true };
        try {
            await openChat();
            expect(screen.getByText(/removed their account/)).toBeTruthy();
            expect(screen.queryByPlaceholderText("Add message...")).toBeNull();
        } finally {
            chat.user = ben;
        }
    });

    it("follows new, edited and deleted messages of other people live", async () => {
        await openChat();
        fakeSocket.receive("receive_message", message("m-3", "Are you there?"));
        await screen.findByText("Are you there?", bubble);

        fakeSocket.receive("message_updated", { id: "m-3", text: "Never mind", roomId: "room-1" });
        await screen.findByText("Never mind", bubble);
        expect(screen.queryByText("Are you there?", bubble)).toBeNull();

        fakeSocket.receive("message_deleted", { _id: "m-3", roomId: "room-1" });
        await waitFor(() => expect(screen.queryByText("Never mind", bubble)).toBeNull());
        expect(screen.getByText("Hello from Ben", bubble)).toBeTruthy();
    });
});
