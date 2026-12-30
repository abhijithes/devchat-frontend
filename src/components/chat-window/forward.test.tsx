import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";

signIn();
const { UsersInChatProvider } = await import("../../contexts/chatListContext");
const { SocketBaseProvider } = await import("../../contexts/SocketBaseContext");
const { CallProvider } = await import("../../contexts/CallContext");
const { default: ChatWindow } = await import("../../pages/chats-window/ChatWindow");
const { default: ChatLayout } = await import("../../layouts/ChatLayout");

const person = (_id: string, firstName: string, lastName: string) => ({
    _id,
    firstName,
    lastName,
    email: `${firstName.toLowerCase()}@example.com`,
});
const asha = person(me.id, "Asha", "Nair");
const ben = person("u-ben", "Ben", "Roy");
const cara = person("u-cara", "Cara", "Lee");
const gone = { ...person("u-gone", "Removed", "user"), removed: true };

const message = (_id: string, text: string, fields: object = {}) => ({
    _id,
    text,
    senderId: ben,
    roomId: "room-1",
    messageType: "text",
    files: [] as object[],
    readby: [],
    createdAt: "2026-12-30T06:00:00Z",
    ...fields,
});
const chat = (_id: string, fields: object) => ({ _id, admins: [], unreadCount: 0, hasUnread: false, ...fields });
const group = (_id: string, name: string) => chat(_id, { type: "group", name, members: [ben, cara, asha] });

const CRASH = "The login page crashes";
let chats: ReturnType<typeof chat>[];
let messages: ReturnType<typeof message>[];
let forwarded: unknown[];

const openChat = async () => {
    renderApp(
        <UsersInChatProvider>
            <SocketBaseProvider>
                <CallProvider>
                    <Routes>
                        <Route element={<ChatLayout />}>
                            <Route path="/chat/:id" element={<ChatWindow />} />
                        </Route>
                    </Routes>
                </CallProvider>
            </SocketBaseProvider>
        </UsersInChatProvider>,
        "/chat/room-1"
    );
    await waitFor(() => expect(document.querySelectorAll(".message")).toHaveLength(messages.length));
};

const box = (id: string) => within(document.getElementById(`message-${id}`)!);
const options = (id = "m-1") => userEvent.click(box(id).getByRole("button", { name: "Message options" }));
const openDialog = async (id = "m-1") => {
    await openChat();
    await options(id);
    await userEvent.click(screen.getByRole("menuitem", { name: "Forward" }));
    return within(await screen.findByRole("dialog", { name: "Forward to" }));
};
type Dialog = Awaited<ReturnType<typeof openDialog>>;
const choose = (dialog: Dialog, name: RegExp) => userEvent.click(dialog.getByRole("checkbox", { name }));
const button = (dialog: Dialog) => dialog.getByRole<HTMLButtonElement>("button", { name: /^Forward/ });

beforeEach(() => {
    signIn();
    chats = [
        chat("room-1", { type: "private", members: [ben] }),
        group("room-2", "Team"),
        chat("room-3", { type: "private", members: [cara] }),
        chat("room-4", { type: "private", members: [gone] }),
    ];
    messages = [message("m-1", CRASH)];
    forwarded = [];
    server.use(
        http.get(`${API}/chat/chat-list`, () => HttpResponse.json({ chats })),
        http.get(`${API}/message/get-messages/:roomId`, ({ params }) =>
            HttpResponse.json({ messages: params.roomId === "room-1" ? messages : [], nextCursor: null, hasMore: false })
        ),
        http.post(`${API}/message/forward`, async ({ request }) => {
            const body = (await request.json()) as { roomIds: string[] };
            forwarded.push(body);
            const data = body.roomIds.map((roomId) => message(`m-${roomId}`, CRASH, { roomId, senderId: asha, isForwarded: true }));
            return HttpResponse.json({ data }, { status: 201 });
        })
    );
});

describe("forwarding a message", () => {
    it("offers the other chats, and sends to the chosen ones together", async () => {
        const dialog = await openDialog();
        expect(dialog.getByText(CRASH)).toBeTruthy();
        // Not the chat it is in, and nobody who can't be written to.
        expect(dialog.getAllByRole("checkbox")).toHaveLength(2);
        expect(button(dialog).disabled).toBe(true);

        await choose(dialog, /Team/);
        expect(button(dialog).textContent).toBe("Forward to Team");
        await choose(dialog, /Cara Lee/);
        await userEvent.click(dialog.getByRole("button", { name: "Forward to 2 chats" }));

        await screen.findByText("Forwarded to 2 chats");
        expect(forwarded).toEqual([{ messageId: "m-1", roomIds: ["room-2", "room-3"] }]);
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Forward to" })).toBeNull());
    });

    it("to one chat leaves a way to go there", async () => {
        const dialog = await openDialog();
        await choose(dialog, /Cara Lee/);
        await userEvent.click(button(dialog));
        const link = await screen.findByRole("link", { name: "Forwarded to Cara Lee" });
        expect(link.getAttribute("href")).toBe("/chat/room-3");
    });

    it("finds chats by name or email, and keeps what was chosen before", async () => {
        const dialog = await openDialog();
        const search = dialog.getByRole("searchbox", { name: "Search your chats" });
        await choose(dialog, /Team/);
        await userEvent.type(search, "cara@{Enter}");
        expect(dialog.getAllByRole("checkbox")).toHaveLength(1);
        // Enter in the field sends nothing.
        expect(forwarded).toEqual([]);
        await choose(dialog, /Cara Lee/);
        await userEvent.type(search, "zzz");
        expect(dialog.getByText("No chat matches that search.")).toBeTruthy();
        expect(button(dialog).textContent).toBe("Forward to 2 chats");
    });

    it("stops at ten chats", async () => {
        chats = [chats[0], ...Array.from({ length: 11 }, (_, i) => group(`room-g${i}`, `Group ${String.fromCharCode(65 + i)}`))];
        const dialog = await openDialog();
        const boxes = dialog.getAllByRole<HTMLInputElement>("checkbox");
        for (const checkbox of boxes.slice(0, 10)) await userEvent.click(checkbox);
        expect(dialog.getByText("You can choose up to 10 chats at a time.")).toBeTruthy();
        expect(boxes[10].disabled).toBe(true);
        await userEvent.click(boxes[0]);
        expect(boxes[10].disabled).toBe(false);
    });

    it("says why it failed, and keeps the choice", async () => {
        server.use(http.post(`${API}/message/forward`, () => HttpResponse.json({ message: "This message was deleted" }, { status: 404 })));
        const dialog = await openDialog();
        await choose(dialog, /Team/);
        await userEvent.click(button(dialog));
        await screen.findByText("This message was deleted");
        expect(dialog.getByRole<HTMLInputElement>("checkbox", { name: /Team/ }).checked).toBe(true);
        expect(button(dialog).disabled).toBe(false);
    });

    it("can be given up", async () => {
        const dialog = await openDialog();
        await choose(dialog, /Team/);
        await userEvent.click(dialog.getByRole("button", { name: "Close without forwarding" }));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Forward to" })).toBeNull());
        expect(forwarded).toEqual([]);
    });

    it("says so when there is no other chat", async () => {
        chats = [chats[0]];
        const dialog = await openDialog();
        expect(dialog.getByText("You have no other chats yet.")).toBeTruthy();
    });
});

describe("a forwarded message", () => {
    it("says so, and can be deleted but not edited", async () => {
        messages = [message("m-1", CRASH, { senderId: asha, isForwarded: true }), message("m-2", "My own words", { senderId: asha })];
        await openChat();
        expect(box("m-1").getByText("Forwarded")).toBeTruthy();
        expect(box("m-2").queryByText("Forwarded")).toBeNull();

        const items = () => screen.getAllByRole("menuitem").map((item) => item.textContent);
        await options("m-1");
        expect(items()).toEqual(["Reply", "Forward", "Copy", "Delete"]);
        await userEvent.keyboard("{Escape}");
        await options("m-2");
        expect(items()).toEqual(["Reply", "Forward", "Copy", "Edit", "Delete"]);
    });
});
