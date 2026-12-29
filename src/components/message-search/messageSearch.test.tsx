import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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

const found = (_id: string, text: string, fields: object = {}) => ({
    _id,
    text,
    senderId: ben,
    roomId: "room-g",
    messageType: "text",
    createdAt: "2026-12-29T10:24:00Z",
    ...fields,
});

/** The back button of a phone, and the address */
const Browser = () => {
    const navigate = useNavigate();
    const { pathname, search } = useLocation();
    return (
        <>
            <button onClick={() => navigate(-1)}>Phone back</button>
            <output>{pathname + search}</output>
        </>
    );
};

const address = () => document.querySelector("output")!.textContent!;
const open = async (path: string) => {
    renderApp(
        <UsersInChatProvider>
            <SocketBaseProvider>
                <CallProvider>
                    <Browser />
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
    await screen.findAllByRole("button", { name: "Search all chats" });
    if (path !== "/chat") await screen.findByPlaceholderText("Add message...");
};

const panel = () => within(screen.getByRole("region", { name: "Search messages" }));
const isPanelOpen = () => screen.queryByRole("region", { name: "Search messages" }) !== null;
const field = () => panel().getByRole<HTMLInputElement>("searchbox");
const press = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
const results = () => panel().getAllByRole("button").filter((button) => button.querySelector("mark"));

let asked: Record<string, string>[];
let answer: (params: Record<string, string>) => object;
const scrolledTo: string[] = [];

beforeEach(() => {
    signIn();
    asked = [];
    scrolledTo.length = 0;
    Element.prototype.scrollIntoView = function () {
        scrolledTo.push(this.id);
    };
    const chat = (_id: string, type: string, name: string | undefined, members: object[]) => ({ _id, type, name, members, admins: [], unreadCount: 0, hasUnread: false });
    answer = () => ({ results: [found("m-3", "Safari again"), found("m-1", "It crashes on safari", { senderId: asha })], nextCursor: null });
    server.use(
        http.get(`${API}/chat/chat-list`, () =>
            HttpResponse.json({ chats: [chat("room-g", "group", "Team", [ben, cara, asha]), chat("room-p", "private", undefined, [cara])] })
        ),
        http.get(`${API}/message/get-messages/:room`, ({ params }) => {
            const ids = params.room === "room-g" ? ["m-1", "m-2", "m-3"] : ["p-1"];
            const messages = ids.map((id) => ({ ...found(id, `Text of ${id}`), roomId: params.room, files: [], readby: [] }));
            return HttpResponse.json({ messages, nextCursor: null, hasMore: false });
        }),
        http.get(`${API}/message/search`, ({ request }) => {
            const params = Object.fromEntries(new URL(request.url).searchParams);
            asked.push(params);
            return HttpResponse.json(answer(params));
        })
    );
});

describe("the search", () => {
    it("looks in the open chat, waits until a word is written, and marks the matches", async () => {
        await open("/chat/room-g");
        await press("Search in this chat");
        expect(panel().getByText("Search in Team")).toBeTruthy();
        expect(document.activeElement).toBe(field());

        await userEvent.type(field(), "safari");
        expect(panel().getByRole("status", { name: "Searching" })).toBeTruthy();
        await panel().findByText("2 messages");
        expect(asked).toEqual([{ q: "safari", roomId: "room-g" }]);
        expect(results().map((button) => button.querySelector("mark")?.textContent)).toEqual(["Safari", "safari"]);
        expect(within(results()[0]).getByText("Ben Roy")).toBeTruthy();
        expect(within(results()[1]).getByText("You")).toBeTruthy();
    });

    it("goes to a result and stays open beside the chat", async () => {
        await open("/chat/room-g");
        await press("Search in this chat");
        await userEvent.type(field(), "safari");
        await panel().findByText("2 messages");
        await userEvent.click(results()[1]);
        await waitFor(() => expect(scrolledTo).toContain("message-m-1"));
        await waitFor(() => expect(address()).toBe("/chat/room-g?find=chat&q=safari&hit=m-1"));
        expect(results()[1].getAttribute("aria-current")).toBe("true");

        await press("Close the search");
        expect(address()).toBe("/chat/room-g");
        expect(isPanelOpen()).toBe(false);
    });

    it("looks in all chats from the list, and opens the right one", async () => {
        answer = () => ({
            results: [found("p-1", "", { roomId: "room-p", senderId: cara, file: { type: "image", originalName: "safari.png" } }), found("m-1", "On Safari")],
            nextCursor: null,
        });
        await open("/chat");
        await userEvent.click(screen.getAllByRole("button", { name: "Search all chats" })[0]);
        expect(panel().getByText("Search all your chats")).toBeTruthy();
        await userEvent.type(field(), "safari");
        await panel().findByText("2 messages");
        expect(asked).toEqual([{ q: "safari" }]);
        expect(results()[0].textContent).toMatch(/Cara Lee.*safari\.png/);
        expect(results()[1].textContent).toMatch(/Team.*Ben: On Safari/);

        await userEvent.click(results()[0]);
        await waitFor(() => expect(address()).toBe("/chat/room-p?find=all&q=safari&hit=p-1"));
        await waitFor(() => expect(scrolledTo).toContain("message-p-1"));
    });

    it("says when there is nothing, and offers the other chats", async () => {
        answer = ({ roomId }) => ({ results: roomId ? [] : [found("p-1", "kube", { roomId: "room-p" })], nextCursor: null });
        await open("/chat/room-g");
        await press("Search in this chat");
        await userEvent.type(field(), "kube");
        await panel().findByText("Nothing found for “kube”");
        await userEvent.click(panel().getByRole("button", { name: "Search all chats" }));
        await panel().findByText("1 message");
        expect(panel().getByRole("button", { name: "All chats" }).getAttribute("aria-pressed")).toBe("true");

        await userEvent.click(panel().getByRole("button", { name: "Clear" }));
        await panel().findByText("Search all your chats");
    });

    it("says when it fails, and tries again", async () => {
        server.use(http.get(`${API}/message/search`, () => HttpResponse.json({ message: "The search took too long." }, { status: 503 }), { once: true }));
        await open("/chat/room-g");
        await press("Search in this chat");
        await userEvent.type(field(), "safari");
        await panel().findByText("The search took too long.");
        await userEvent.click(panel().getByRole("button", { name: "Try again" }));
        await panel().findByText("2 messages");
    });

    it("loads older results when asked", async () => {
        answer = ({ cursor }) => (cursor ? { results: [found("m-1", "safari 1")], nextCursor: null } : { results: [found("m-3", "safari 3")], nextCursor: "next" });
        await open("/chat/room-g?find=chat&q=safari");
        await panel().findByText("1+ messages");
        await userEvent.click(panel().getByRole("button", { name: "Show older messages" }));
        await panel().findByText("2 messages");
        expect(asked.at(-1)).toEqual({ q: "safari", roomId: "room-g", cursor: "next" });
    });
});

describe("the search on a phone", () => {
    const wide = window.innerWidth;
    beforeEach(() => {
        window.innerWidth = 390;
    });
    afterEach(() => {
        window.innerWidth = wide;
    });

    it("steps from one result to the next, and goes back to all of them", async () => {
        answer = ({ cursor }) =>
            cursor
                ? { results: [found("m-1", "safari 1")], nextCursor: null }
                : { results: [found("m-3", "safari 3"), found("m-2", "safari 2")], nextCursor: "next" };
        await open("/chat/room-g");
        await press("Search in this chat");
        await userEvent.type(field(), "safari");
        await panel().findByText("2+ messages");
        await userEvent.click(results()[0]);

        await screen.findByText("1 of 2+");
        expect(screen.getByRole<HTMLButtonElement>("button", { name: "Newer result" }).disabled).toBe(true);
        await press("Older result");
        await screen.findByText("2 of 2+");
        // The next one isn't loaded yet.
        await press("Older result");
        await screen.findByText("3 of 3");
        expect(screen.getByRole<HTMLButtonElement>("button", { name: "Older result" }).disabled).toBe(true);
        await waitFor(() => expect(scrolledTo).toContain("message-m-1"));
        await press("Newer result");
        await screen.findByText("2 of 3");

        // However many results were opened, one step back leads to the list, and one more to the chat.
        await press("Phone back");
        expect(address()).toBe("/chat/room-g?find=chat&q=safari");
        expect(screen.queryByRole("button", { name: "Older result" })).toBeNull();
        await press("Phone back");
        expect(address()).toBe("/chat/room-g");
        expect(isPanelOpen()).toBe(false);
    });

    it("ends at the message that was found", async () => {
        await open("/chat/room-g");
        await press("Search in this chat");
        await userEvent.type(field(), "safari");
        await panel().findByText("2 messages");
        await userEvent.click(results()[0]);
        await waitFor(() => expect(address()).toMatch(/hit=m-3$/));
        await press("Back to the results");
        expect(address()).toBe("/chat/room-g?find=chat&q=safari");
        await userEvent.click(results()[0]);
        await press("End the search");
        expect(address()).toBe("/chat/room-g");
    });
});
