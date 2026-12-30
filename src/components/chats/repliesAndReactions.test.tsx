import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import { fakeSocket } from "../../test/socket";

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

const message = (_id: string, text: string, fields: object = {}) => ({
    _id,
    text,
    senderId: ben,
    roomId: "room-g",
    messageType: "text",
    files: [],
    readby: [],
    reactions: [] as { user: typeof ben; emoji: string }[],
    createdAt: "2026-12-29T10:24:00Z",
    ...fields,
});

const CRASH = "The login page crashes";
const quote = { _id: "m-1", senderId: ben, text: CRASH, messageType: "text", files: [] };

let messages: ReturnType<typeof message>[];
let sent: Record<string, unknown>[];
let reacted: unknown[];

const openChat = async (type = "group") => {
    server.use(
        http.get(`${API}/chat/chat-list`, () =>
            HttpResponse.json({
                chats: [{ _id: "room-g", type, name: "Team", members: type === "group" ? [ben, cara, asha] : [ben], admins: [me.id], unreadCount: 0, hasUnread: false }],
            })
        )
    );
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
        "/chat/room-g"
    );
    await screen.findByPlaceholderText("Add message...");
    await waitFor(() => expect(document.querySelectorAll(".message")).toHaveLength(messages.length));
};

const box = (id: string) => within(document.getElementById(`message-${id}`)!);
const field = () => screen.getByPlaceholderText<HTMLTextAreaElement>("Add message...");
const press = (name: string | RegExp, id = "m-1") => userEvent.click(box(id).getByRole("button", { name }));
// It slides away, so it stays on the page for a moment without being usable.
const strip = () => {
    const button = screen.queryByRole("button", { name: "Don't reply to this message" });
    return button?.closest("[inert]") ? null : button;
};

beforeEach(() => {
    signIn();
    messages = [message("m-1", CRASH), message("m-2", "On it", { senderId: cara, replyTo: quote })];
    sent = [];
    reacted = [];
    server.use(
        http.get(`${API}/message/get-messages/room-g`, () => HttpResponse.json({ messages, nextCursor: null, hasMore: false })),
        http.post(`${API}/message/create`, async ({ request }) => {
            const body = (await request.json()) as Record<string, unknown>;
            sent.push(body);
            const data = message("m-new", String(body.text), { clientId: body.clientId, senderId: asha, ...(body.replyTo ? { replyTo: quote } : {}) });
            return HttpResponse.json({ data }, { status: 201 });
        }),
        http.put(`${API}/message/reaction/:id`, async ({ request, params }) => {
            reacted.push([params.id, ((await request.json()) as { emoji: string | null }).emoji]);
            return HttpResponse.json({});
        })
    );
});

describe("a reply", () => {
    it("is written under the message it answers, and carries its id", async () => {
        await openChat();
        await press("Reply");
        expect(screen.getByText("Replying to Ben Roy")).toBeTruthy();
        expect(document.activeElement).toBe(field());

        await userEvent.type(field(), "Looking now{Enter}");
        await waitFor(() => expect(sent).toEqual([expect.objectContaining({ text: "Looking now", replyTo: "m-1" })]));
        expect(strip()).toBeNull();
        await waitFor(() => expect(box("m-new").getByRole("button", { name: /Ben Roy.*The login page crashes/ })).toBeTruthy());

        // The next one answers nothing.
        await userEvent.type(field(), "Hello{Enter}");
        await waitFor(() => expect(sent).toHaveLength(2));
        expect(sent[1]).not.toHaveProperty("replyTo");
    });

    it("can be given up, with the button or Escape, and what was written stays", async () => {
        await openChat();
        await press("Reply");
        await userEvent.type(field(), "Hm");
        await userEvent.click(strip()!);
        expect(strip()).toBeNull();
        await press("Reply");
        await userEvent.keyboard("{Escape}");
        expect(strip()).toBeNull();
        expect(field().value).toBe("Hm");
    });

    it("leads to the message it answers", async () => {
        const scrolledTo: string[] = [];
        await openChat();
        Element.prototype.scrollIntoView = function () {
            scrolledTo.push(this.id);
        };
        await press(/Ben Roy/, "m-2");
        await waitFor(() => expect(scrolledTo).toContain("message-m-1"));
    });

    it("follows an edit, and loses the words when the message is deleted", async () => {
        await openChat();
        fakeSocket.receive("message_updated", { id: "m-1", text: "It works again", roomId: "room-g" });
        await box("m-2").findByRole("button", { name: /It works again/ });

        await press("Reply");
        fakeSocket.receive("message_deleted", { _id: "m-1", roomId: "room-g" });
        await box("m-2").findByText("The message was deleted");
        expect(box("m-2").queryByText(/It works again/)).toBeNull();
        expect(box("m-2").getByText("On it")).toBeTruthy();
        // It can't be answered any more either.
        expect(strip()).toBeNull();
    });
});

describe("reactions", () => {
    it("are picked beside the message, changed, and taken back", async () => {
        await openChat();
        await press("React");
        await userEvent.click(screen.getByRole("button", { name: "React with 👀" }));
        const eyes = await box("m-1").findByRole("button", { name: "👀 from you" });
        expect(eyes.getAttribute("aria-pressed")).toBe("true");

        await press("React");
        await userEvent.click(screen.getByRole("button", { name: "React with ✅" }));
        await box("m-1").findByRole("button", { name: "✅ from you" });
        expect(box("m-1").queryByRole("button", { name: /^👀/ })).toBeNull();

        await press("✅ from you");
        await waitFor(() => expect(box("m-1").queryByRole("button", { name: /^✅/ })).toBeNull());
        await waitFor(() => expect(reacted).toEqual([["m-1", "👀"], ["m-1", "✅"], ["m-1", null]]));
    });

    it("of others show live, and a press on one adds yours", async () => {
        await openChat();
        fakeSocket.receive("message_reactions", { id: "m-1", roomId: "room-g", reactions: [{ user: ben, emoji: "🎉" }, { user: cara, emoji: "🎉" }] });
        const chip = await box("m-1").findByRole("button", { name: "🎉 from Ben Roy and Cara Lee" });
        expect(chip.textContent).toMatch(/^🎉2/);
        await userEvent.click(chip);
        await box("m-1").findByRole("button", { name: "🎉 from Ben Roy, Cara Lee, and you" });
        await waitFor(() => expect(reacted).toEqual([["m-1", "🎉"]]));
    });

    it("go back to what they were when saving fails", async () => {
        server.use(http.put(`${API}/message/reaction/:id`, () => HttpResponse.json({}, { status: 500 })));
        await openChat();
        await press("React");
        await userEvent.click(screen.getByRole("button", { name: "React with 👍" }));
        await screen.findByText("Your reaction couldn't be saved. Please try again.");
        expect(box("m-1").queryByRole("button", { name: /^👍/ })).toBeNull();
    });

    it("show no number in a private chat, unless both chose the same", async () => {
        messages = [message("m-1", CRASH, { reactions: [{ user: asha, emoji: "❤️" }] }), message("m-2", "Hi", { reactions: [{ user: asha, emoji: "👍" }, { user: ben, emoji: "👍" }] })];
        await openChat("private");
        expect(box("m-1").getByRole("button", { name: "❤️ from you" }).textContent).not.toMatch(/\d/);
        expect(box("m-2").getByRole("button", { name: /^👍/ }).textContent).toMatch(/^👍2/);
    });
});

describe("on a phone", () => {
    const wide = window.innerWidth;
    beforeEach(() => {
        window.innerWidth = 390;
    });
    afterEach(() => {
        window.innerWidth = wide;
        vi.useRealTimers();
    });

    const bubble = (id = "m-1") => document.getElementById(`message-${id}`)!.querySelector(".message")!;
    const drag = (element: Element, from: [number, number], to: [number, number]) => {
        const at = ([clientX, clientY]: [number, number]) => ({ touches: [{ clientX, clientY }] });
        fireEvent.touchStart(element, at(from));
        fireEvent.touchMove(element, at(to));
        return fireEvent.touchEnd(element);
    };

    it("a swipe to the right starts a reply, and a scroll or a short one doesn't", async () => {
        await openChat();
        expect(drag(bubble(), [100, 300], [110, 200])).toBe(true);
        expect(drag(bubble(), [100, 300], [130, 302])).toBe(false);
        expect(drag(bubble(), [200, 300], [90, 300])).toBe(true);
        // From the side of the screen, Android goes back.
        expect(drag(bubble(), [10, 300], [200, 300])).toBe(true);
        expect(strip()).toBeNull();

        expect(drag(bubble(), [100, 300], [200, 305])).toBe(false);
        await screen.findByText("Replying to Ben Roy");
    });

    it("holding a message shows the emojis and the actions together", async () => {
        await openChat();
        vi.useFakeTimers();
        fireEvent.touchStart(bubble(), { touches: [{ clientX: 100, clientY: 300 }] });
        act(() => vi.advanceTimersByTime(600));
        fireEvent.touchEnd(bubble());
        vi.useRealTimers();
        const menu = within(screen.getByRole("menu"));
        expect(menu.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Reply", "Forward", "Copy"]);
        await userEvent.click(menu.getByRole("button", { name: "React with ❤️" }));
        await box("m-1").findByRole("button", { name: "❤️ from you" });
        expect(screen.queryByRole("menu")).toBeNull();
    });

    it("holding a reaction shows who reacted", async () => {
        messages = [message("m-1", CRASH, { reactions: [{ user: ben, emoji: "👍" }, { user: cara, emoji: "✅" }, { user: asha, emoji: "✅" }] })];
        await openChat();
        vi.useFakeTimers();
        const chip = box("m-1").getByRole("button", { name: /^👍/ });
        fireEvent.touchStart(chip, { touches: [{ clientX: 100, clientY: 300 }] });
        act(() => vi.advanceTimersByTime(600));
        fireEvent.touchEnd(chip);
        vi.useRealTimers();
        const dialog = within(screen.getByRole("dialog", { name: "Reactions" }));
        expect(dialog.getByRole("button", { name: "All 3" })).toBeTruthy();
        expect(dialog.getAllByRole("listitem")).toHaveLength(3);
        await userEvent.click(dialog.getByRole("button", { name: "✅ 2" }));
        expect(dialog.getAllByRole("listitem")).toHaveLength(2);
        await userEvent.click(dialog.getByRole("button", { name: /Tap to remove/ }));
        await waitFor(() => expect(reacted).toEqual([["m-1", null]]));
        expect(screen.queryByRole("dialog", { name: "Reactions" })).toBeNull();
    });
});
