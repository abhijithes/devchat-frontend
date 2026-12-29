import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import { fakeSocket } from "../../test/socket";
import { splitAtNames } from "../../utils/mentions";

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
const cara = person("u-cara", "Cara", "Benny");

const message = (_id: string, text: string, fields: object = {}) => ({
    _id,
    text,
    senderId: ben,
    roomId: "room-g",
    messageType: "text",
    files: [],
    readby: [],
    createdAt: "2026-12-29T10:24:00Z",
    ...fields,
});

let chat: Record<string, unknown>;
let messages: ReturnType<typeof message>[];
let sent: Record<string, unknown>[];

const open = async (path = "/chat/room-g") => {
    renderApp(
        <UsersInChatProvider>
            <SocketBaseProvider>
                <CallProvider>
                    <Routes>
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
    if (path === "/chat") return;
    await screen.findByPlaceholderText("Add message...");
    await waitFor(() => expect(document.querySelectorAll(".message")).toHaveLength(messages.length));
};

const field = () => screen.getByPlaceholderText<HTMLTextAreaElement>("Add message...");
const options = () => screen.queryAllByRole("option").map((option) => option.querySelector(".font-medium")?.textContent);
const toMention = () => screen.queryByRole("button", { name: "Go to the message that mentions you" });

beforeEach(() => {
    signIn();
    chat = { _id: "room-g", type: "group", name: "Team", members: [cara, ben, asha], admins: [me.id], unreadCount: 0, hasUnread: false, unreadMention: null };
    messages = [message("m-1", "Hello")];
    sent = [];
    server.use(
        http.get(`${API}/chat/chat-list`, () => HttpResponse.json({ chats: [chat] })),
        http.get(`${API}/message/get-messages/room-g`, () => HttpResponse.json({ messages, nextCursor: null, hasMore: false })),
        http.post(`${API}/message/create`, async ({ request }) => {
            const body = (await request.json()) as Record<string, unknown>;
            sent.push(body);
            return HttpResponse.json({ data: message("m-new", String(body.text), { clientId: body.clientId, senderId: asha }) }, { status: 201 });
        })
    );
});

describe("names in a text", () => {
    const found = (text: string) =>
        splitAtNames(text, ["Ann", "Ann Lee", "Zoë O'Neil (QA)"]).filter(({ isName }) => isName).map((part) => part.text);

    it("are whole names, the longest first", () => {
        expect(found("@Ann Lee, (@ann) and @Zoë O'Neil (QA)!")).toEqual(["@Ann Lee", "@ann", "@Zoë O'Neil (QA)"]);
        expect(found("@Anna mail@Ann https://a.test/@Ann Ann")).toEqual([]);
        expect(splitAtNames("Hi @Ann!", ["Ann"]).map(({ text }) => text)).toEqual(["Hi ", "@Ann", "!"]);
    });
});

describe("the list after an @", () => {
    it("finds people in the group and puts the name in with the keyboard", async () => {
        await open();
        await userEvent.type(field(), "Thanks @");
        // Nobody mentions themselves.
        expect(options()).toEqual(["Cara Benny", "Ben Roy", "everyone"]);
        // A first name counts more than a last name.
        await userEvent.type(field(), "ben");
        expect(options()).toEqual(["Ben Roy", "Cara Benny"]);

        await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}");
        expect(screen.getAllByRole("option")[1].getAttribute("aria-selected")).toBe("true");
        await userEvent.keyboard("{Enter}");
        expect(field().value).toBe("Thanks @Cara Benny ");
        expect(options()).toEqual([]);
        expect(sent).toEqual([]);

        await userEvent.type(field(), "@ben{Tab}bye{Enter}");
        await waitFor(() => expect(sent).toEqual([expect.objectContaining({ text: "Thanks @Cara Benny @Ben Roy bye" })]));
        expect(sent[0]).not.toHaveProperty("mentions");
    });

    it("works with a tap, and closes with Escape", async () => {
        await open();
        await userEvent.type(field(), "@be");
        await userEvent.click(screen.getByRole("option", { name: /Ben Roy/ }));
        expect(field().value).toBe("@Ben Roy ");
        expect(document.activeElement).toBe(field());

        await userEvent.type(field(), "@c{Escape}");
        expect(options()).toEqual([]);
        expect(field().value).toBe("@Ben Roy @c");
    });

    it("lets Enter send a name that is written out", async () => {
        await open();
        await userEvent.type(field(), "@Ben Roy{Enter}");
        await waitFor(() => expect(sent).toHaveLength(1));
    });

    it("offers everyone only to group admins, and nobody in a private chat or in an email", async () => {
        chat.admins = [ben._id];
        await open();
        await userEvent.type(field(), "@");
        expect(options()).toEqual(["Cara Benny", "Ben Roy"]);
        await userEvent.clear(field());
        await userEvent.type(field(), "mail@");
        expect(options()).toEqual([]);
    });

    it("stays closed in a private chat", async () => {
        chat = { ...chat, type: "private", members: [ben] };
        await open();
        await userEvent.type(field(), "@");
        expect(options()).toEqual([]);
    });
});

describe("a message with mentions", () => {
    const names = (id: string) =>
        [...document.querySelectorAll(`#message-${id} .text-violet-700.font-medium`)]
            .filter((element) => element.textContent?.startsWith("@"))
            .map((element) => [element.textContent, element.className.includes("bg-violet-100")]);

    it("colors the names, and fills your own", async () => {
        messages = [
            message("m-1", "@Asha Nair and @Ben Roy, not @Cara Benny", { mentions: [{ user: me.id, name: "Asha Nair" }, { user: "u-ben", name: "Ben Roy" }] }),
            message("m-2", "@everyone", { mentions: [], mentionsEveryone: true }),
            message("m-3", "@everyone", { mentions: [], mentionsEveryone: true, senderId: asha }),
        ];
        await open();
        expect(names("m-1")).toEqual([["@Asha Nair", true], ["@Ben Roy", false]]);
        expect(names("m-2")).toEqual([["@everyone", true]]);
        expect(names("m-3")).toEqual([["@everyone", false]]);

        fakeSocket.receive("message_updated", { id: "m-1", text: "@Cara Benny", roomId: "room-g", mentions: [{ user: "u-cara", name: "Cara Benny" }], mentionsEveryone: false });
        await waitFor(() => expect(names("m-1")).toEqual([["@Cara Benny", false]]));
    });
});

describe("an unread mention", () => {
    it("shows in the chat list, and a button in the chat leads to it", async () => {
        const scrolledTo: string[] = [];
        chat = { ...chat, unreadCount: 2, hasUnread: true, unreadMention: "m-1" };
        messages = [message("m-1", "@Asha Nair", { mentions: [{ user: me.id, name: "Asha Nair" }] }), message("m-2", "Later")];
        await open("/chat");
        await screen.findAllByRole("img", { name: "You were mentioned" });

        await userEvent.click(screen.getAllByRole("button", { name: /Team/ })[0]);
        await waitFor(() => expect(toMention()).toBeTruthy());
        expect(screen.queryByRole("img", { name: "You were mentioned" })).toBeNull();

        Element.prototype.scrollIntoView = function () {
            scrolledTo.push(this.id);
        };
        await userEvent.click(toMention()!);
        await waitFor(() => expect(scrolledTo).toContain("message-m-1"));
        expect(toMention()).toBeNull();
    });

    it("loads the notifications and the chat list again once it was read", async () => {
        let loaded = 0;
        server.use(
            http.patch(`${API}/message/markasread`, () => HttpResponse.json({ success: true, updated: ["m-1"], mentionsRead: true })),
            http.get(`${API}/notifications/`, () => {
                loaded += 1;
                return HttpResponse.json({ notifications: [] });
            })
        );
        await open();
        await waitFor(() => expect(loaded).toBeGreaterThan(1));
    });

    it("pops up with the group and the words, and leads to the message", async () => {
        await open("/chat");
        const data = {
            _id: "n-1",
            type: "mention",
            message: "Ben mentioned you in Team",
            detail: "@Asha Nair can you look?",
            read: false,
            senderId: ben,
            navigationPath: "/chat/room-g?message=m-1",
            timeStamp: "2026-12-29T10:24:00Z",
        };
        fakeSocket.receive("get_notification", { data, slug: "Ben mentioned you", navigationPath: data.navigationPath });
        await screen.findByText("@Asha Nair can you look?");
        await userEvent.click(screen.getByRole("link", { name: "Ben mentioned you in Team" }));
        await screen.findByPlaceholderText("Add message...");
    });
});
