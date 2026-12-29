import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import { fakeSocket } from "../../test/socket";
import { shortAgo } from "../../utils/shortAgo";
import { findGithubLink, withShortLinks } from "./githubLink";

signIn();
const { UsersInChatProvider } = await import("../../contexts/chatListContext");
const { SocketBaseProvider } = await import("../../contexts/SocketBaseContext");
const { CallProvider } = await import("../../contexts/CallContext");
const { default: ChatWindow } = await import("../../pages/chats-window/ChatWindow");
const { default: ChatLayout } = await import("../../layouts/ChatLayout");

const ben = { _id: "u-ben", firstName: "Ben", lastName: "Roy", email: "ben@example.com" };
const LINK = "https://github.com/example/shop-app/pull/214";
const card = { kind: "pull", state: "open", title: "Keep people signed in", author: "octocat", at: "2026-12-29T08:00:00Z", additions: 64, deletions: 12, comments: 2 };

let text: string;
let fields: object;
let asked: Record<string, string>[];
let answer: () => Response;

const open = async () => {
    server.use(
        http.get(`${API}/chat/chat-list`, () =>
            HttpResponse.json({ chats: [{ _id: "room-1", type: "private", members: [ben], admins: [me.id], unreadCount: 0, hasUnread: false, lastMessage: { text } }] })
        ),
        http.get(`${API}/message/get-messages/room-1`, () => {
            const message = { _id: "m-1", text, senderId: ben, roomId: "room-1", messageType: "text", files: [], readby: [], createdAt: "2026-12-29T10:24:00Z", ...fields };
            return HttpResponse.json({ messages: [message], nextCursor: null, hasMore: false });
        }),
        http.get(`${API}/github/card`, ({ request }) => {
            asked.push(Object.fromEntries(new URL(request.url).searchParams));
            return answer();
        })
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
        "/chat/room-1"
    );
    await waitFor(() => expect(document.querySelector(".message")).toBeTruthy());
};
const bubble = () => within(document.querySelector<HTMLElement>(".message")!);
const links = () => bubble().queryAllByRole("link").map((link) => [link.getAttribute("href"), link.textContent]);

beforeEach(() => {
    signIn();
    text = LINK;
    fields = {};
    asked = [];
    answer = () => HttpResponse.json({ card });
});

describe("a link to GitHub", () => {
    it("is found with what follows it, but without the end of the sentence", () => {
        const found = (value: string) => findGithubLink(value)?.url;
        expect(found(`See ${LINK}.`)).toBe(LINK);
        expect(found(`(${LINK}/files#diff-1), ok`)).toBe(`${LINK}/files#diff-1`);
        expect(found(`${LINK}/`)).toBe(`${LINK}/`);
        expect(findGithubLink("http://www.github.com/a/b.c/issues/7")).toEqual(expect.objectContaining({ owner: "a", repo: "b.c", kind: "issues", number: "7" }));
        for (const other of [`${LINK}abc`, "https://github.com/a/b", "https://github.com.example.com/a/b/pull/1", "https://github.com/a/b/pull/0"]) {
            expect(found(other)).toBeUndefined();
        }
        expect(withShortLinks(`Two: ${LINK}, https://github.com/a/b/issues/7!`)).toBe("Two: shop-app#214, b#7!");
    });

    it("says how long ago in few words", () => {
        const now = Date.UTC(2026, 11, 29, 12);
        const ago = (hours: number) => shortAgo(new Date(now - hours * 3_600_000).toISOString(), now);
        expect([ago(0), ago(2), ago(25), ago(24 * 8)]).toEqual(["just now", "2 hours ago", "yesterday", "last week"]);
    });
});

describe("a GitHub card", () => {
    it("takes the place of the link, and opens it", async () => {
        text = `Can you look? ${LINK}/files`;
        await open();
        await bubble().findByText("Keep people signed in");
        expect(asked).toEqual([{ owner: "example", repo: "shop-app", kind: "pull", number: "214" }]);
        expect(links()).toEqual([[`${LINK}/files`, expect.stringMatching(/example\/shop-app #214.*Open.*octocat, .*\+64 −12/)]]);
        expect(bubble().getByText("Can you look?")).toBeTruthy();
    });

    it("leaves a short link where it stands in a sentence", async () => {
        text = `I think ${LINK} is ready`;
        await open();
        await bubble().findByText("Keep people signed in");
        expect(links()[0]).toEqual([LINK, "shop-app#214"]);
        expect(document.querySelector(".message")!.textContent).toContain("I think shop-app#214 is ready");
    });

    it.each([
        [{ ...card, state: "merged" }, "Merged", "violet"],
        [{ ...card, state: "closed" }, "Closed", "red"],
        [{ ...card, state: "draft" }, "Draft", "zinc"],
        [{ kind: "issue", state: "closed", title: "Old logo", author: null, at: null, comments: 1 }, "Closed", "violet"],
    ])("shows the state %#", async (shown, label, color) => {
        answer = () => HttpResponse.json({ card: shown });
        await open();
        expect((await bubble().findByText(label)).className).toContain(`text-${color}-700`);
    });

    it("says when it is private, and when GitHub can't be asked", async () => {
        answer = () => HttpResponse.json({ card: null, reason: "private" });
        await open();
        await bubble().findByText("Private, or no longer there");
        expect(links()[0][0]).toBe(LINK);
    });

    it("stays a link when the server doesn't answer", async () => {
        answer = () => HttpResponse.json({}, { status: 500 });
        await open();
        await bubble().findByText("No preview right now");
        expect(links()[0][0]).toBe(LINK);
    });

    it("isn't made for code, and goes when the link is edited away", async () => {
        await open();
        await bubble().findByText("Keep people signed in");
        fakeSocket.receive("message_updated", { id: "m-1", text: "Never mind", roomId: "room-1" });
        await bubble().findByText("Never mind");
        expect(links()).toEqual([]);
    });

    it("leaves code as it is", async () => {
        fields = { messageType: "code" };
        await open();
        expect(asked).toEqual([]);
    });

    it("is one short name in the chat list", async () => {
        text = `Look: ${LINK}`;
        await open();
        expect((await screen.findAllByText("Look: shop-app#214")).length).toBeGreaterThan(0);
    });
});
