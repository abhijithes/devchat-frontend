import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Link, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { renderApp, signIn } from "../test/helpers";
import { API, server } from "../test/server";
import { fakeSocket } from "../test/socket";

signIn();
const { UsersInChatProvider, useUsersInChat } = await import("../contexts/chatListContext");
const { SocketBaseProvider } = await import("../contexts/SocketBaseContext");
const { CallProvider } = await import("../contexts/CallContext");
const { default: ChatWindow } = await import("../pages/chats-window/ChatWindow");
const { default: ChatLayout } = await import("./ChatLayout");

const ben = { _id: "u-ben", firstName: "Ben", lastName: "Roy", email: "ben@example.com" };
const cara = { _id: "u-cara", firstName: "Cara", lastName: "Lee", email: "cara@example.com" };
const chat = (_id: string, members: object[], type = "private") => ({ _id, members, type, name: "Team", unreadCount: 0, hasUnread: false });

const Other = () => <p>{useUsersInChat().activeChat ? "A chat is open" : "No chat is open"}</p>;

const open = (path: string) =>
    renderApp(
        <UsersInChatProvider>
            <SocketBaseProvider>
                <CallProvider>
                    <Link to="/other">Leave</Link>
                    <Routes>
                        <Route path="/other" element={<Other />} />
                        <Route element={<ChatLayout />}>
                            <Route path="/chat" element={<p>Select a Chat</p>} />
                            <Route path="/chat/:id" element={<ChatWindow />} />
                        </Route>
                    </Routes>
                </CallProvider>
            </SocketBaseProvider>
        </UsersInChatProvider>,
        path
    );

describe("the chat pages", () => {
    let chats: object[];
    let created: unknown[];

    beforeEach(() => {
        signIn();
        chats = [];
        created = [];
        server.use(
            http.get(`${API}/chat/chat-list`, () => HttpResponse.json({ chats })),
            http.get(`${API}/message/get-messages/:id`, () => HttpResponse.json({ messages: [], nextCursor: null, hasMore: false })),
            http.get(`${API}/users/searchUser/:id`, () => HttpResponse.json([ben, cara])),
            http.post(`${API}/chat/create`, async ({ request }) => {
                const body = (await request.json()) as { recieverIds: string[] };
                created.push(body);
                const isGroup = body.recieverIds.length > 1;
                chats = [...chats, isGroup ? chat("room-g", [ben, cara], "group") : chat("room-1", [ben])];
                return HttpResponse.json({ chatId: isGroup ? "room-g" : "room-1" });
            })
        );
    });

    it("show the open chat once", async () => {
        chats = [chat("room-1", [ben])];
        open("/chat/room-1");
        expect(await screen.findAllByPlaceholderText("Add message...")).toHaveLength(1);
        await waitFor(() => expect(fakeSocket.sent.filter(({ event }) => event === "join_room")).toHaveLength(1));
    });

    it("say so when there are no chats, or when they can't be loaded", async () => {
        const { container, unmount } = open("/chat");
        expect(container.querySelector(".animate-pulse")).toBeTruthy();
        await screen.findAllByText(/No chats yet/);
        expect(container.querySelector(".animate-pulse")).toBeNull();
        unmount();

        server.use(http.get(`${API}/chat/chat-list`, () => new HttpResponse(null, { status: 500 })));
        open("/chat");
        await screen.findAllByText(/couldn't be loaded/, {}, { timeout: 3000 });
    });

    it("start a chat, and a group only when asked for one", async () => {
        const choose = async (button: string, people: string[], groupName?: string) => {
            await userEvent.click(screen.getByRole("button", { name: button }));
            const search = await screen.findByPlaceholderText("Search users...");
            const dialog = search.parentElement!;
            if (groupName) await userEvent.type(screen.getByLabelText("Group Name"), groupName);
            else expect(screen.queryByLabelText("Group Name")).toBeNull();
            for (const person of people) await userEvent.click(await within(dialog).findByText(person));
            await userEvent.click(within(dialog).getByRole("button", { name: /Go to chat/ }));
        };
        open("/chat");
        await choose("New group chat", ["ben@example.com", "cara@example.com"], "Team");
        await screen.findByRole("heading", { name: "Team" });
        await choose("New chat", ["ben@example.com"]);
        await screen.findByRole("heading", { name: "Ben Roy" });
        expect(created).toEqual([{ recieverIds: ["u-ben", "u-cara"], name: "Team" }, { recieverIds: ["u-ben"] }]);
    });

    it("don't leave the loader up when a chat can't be started", async () => {
        server.use(http.post(`${API}/chat/create`, () => new HttpResponse(null, { status: 500 })));
        open("/chat");
        await userEvent.click(screen.getByRole("button", { name: "New chat" }));
        await userEvent.click(await screen.findByText("ben@example.com"));
        await userEvent.click(screen.getByRole("button", { name: /Go to chat/ }));
        await screen.findByText(/couldn't be opened/);
    });

    it("close the chat when leaving, so that notifications come again", async () => {
        chats = [chat("room-1", [ben])];
        open("/chat/room-1");
        await waitFor(() => expect(fakeSocket.sent.some(({ event }) => event === "join_room")).toBe(true));
        await userEvent.click(screen.getByRole("link", { name: "Leave" }));
        await screen.findByText("No chat is open");
    });
});
