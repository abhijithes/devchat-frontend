import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useEffect } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import { fakeSocket } from "../../test/socket";

const ben = { _id: "u-ben", firstName: "Ben", lastName: "Roy", email: "ben@example.com" };
const chat = { roomId: "room-1", type: "private", user: ben, allMembers: [ben], unreadCount: 0, hasUnread: false };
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

const openChat = async () => {
    // Loaded after signing in, because the chat requests read the token when their module loads.
    const { UsersInChatProvider, useUsersInChat } = await import("../../contexts/chatListContext");
    const { SocketBaseProvider } = await import("../../contexts/SocketBaseContext");
    const { CallProvider } = await import("../../contexts/CallContext");
    const { default: ChatWindow } = await import("./ChatWindow");

    const OpenChat = () => {
        const { setActiveChat } = useUsersInChat();
        useEffect(() => setActiveChat?.(chat), [setActiveChat]);
        return <ChatWindow />;
    };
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
        expect(fakeSocket.auth).toEqual({ token: "token-of-asha" });
        expect(fakeSocket.sent).toContainEqual({ event: "join_room", data: "room-1" });
        expect(requests[0].authorization).toBe("Bearer token-of-asha");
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
                body: { roomId: "room-1", text: "Hi Ben", files: [], messageType: "text" },
            })
        );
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
