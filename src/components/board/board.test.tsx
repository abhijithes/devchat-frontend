import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import { fakeSocket } from "../../test/socket";
import type { Board } from "../../types/board";
import type BoardCanvas from "./BoardCanvas";

// Stands in for Excalidraw, which has a test of its own. The test decides what happens on the board.
type CanvasProps = Parameters<typeof BoardCanvas>[0];
const canvas = vi.hoisted(() => ({ props: null as unknown }));
vi.mock("./BoardCanvas", () => ({
    default: (props: CanvasProps) => {
        canvas.props = props;
        return <p>Canvas of {props.boardId}</p>;
    },
}));
const board = () => canvas.props as CanvasProps;

signIn();
const { UsersInChatProvider } = await import("../../contexts/chatListContext");
const { SocketBaseProvider } = await import("../../contexts/SocketBaseContext");
const { CallProvider } = await import("../../contexts/CallContext");
const { default: ChatWindow } = await import("../../pages/chats-window/ChatWindow");
const { default: ChatLayout } = await import("../../layouts/ChatLayout");

const ROOM = "a".repeat(24);
const [PLAN, LOGIN, NEW] = ["1", "2", "3"].map((digit) => digit.repeat(24));
const person = (_id: string, firstName: string) => ({ _id, firstName, lastName: "Roy", email: `${firstName.toLowerCase()}@example.com` });
const [asha, ben, cara] = [person(me.id, "Asha"), person("u-ben", "Ben"), person("u-cara", "Cara")];
const message = (_id: string, text: string, senderId = ben) => ({
    _id, text, senderId, roomId: ROOM, messageType: "text", files: [], readby: [], createdAt: "2026-12-31T06:00:00Z",
});

const Address = () => {
    const { pathname, search } = useLocation();
    return <p data-testid="address">{pathname + search}</p>;
};
const address = () => screen.getByTestId("address").textContent;

const render = (path = `/chat/${ROOM}`) =>
    renderApp(
        <UsersInChatProvider>
            <SocketBaseProvider>
                <CallProvider>
                    <Address />
                    <Routes>
                        <Route element={<ChatLayout />}>
                            <Route path="/chat" element={<p>Select a Chat</p>} />
                            <Route path="/chat/:id" element={<ChatWindow />} />
                        </Route>
                    </Routes>
                </CallProvider>
            </SocketBaseProvider>
        </UsersInChatProvider>,
        path,
    );

const press = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
const panel = () => screen.queryByRole("dialog", { name: "Whiteboard" });
/** The board is there, with these people on it. */
const goesLive = (...ids: string[]) =>
    act(() => {
        board().onState("live");
        board().onPeople(ids.map((id) => ({ socketId: `tab-of-${id}`, id })));
    });

describe("the whiteboards of a chat", () => {
    let boards: Board[];
    let messages: ReturnType<typeof message>[];
    let reads: number;
    let sent: { text: string }[];

    const make = (_id: string, name: string, more: Partial<Board> = {}): Board => ({
        _id, name, roomId: ROOM, createdBy: me.id, updatedAt: new Date().toISOString(), people: [], ...more,
    });

    beforeEach(() => {
        signIn();
        boards = [make(PLAN, "Plan"), make(LOGIN, "Login flow", { createdBy: "u-ben" })];
        messages = [message("m-1", "Hello")];
        reads = 0;
        sent = [];
        server.use(
            http.get(`${API}/chat/chat-list`, () =>
                HttpResponse.json({
                    chats: [{ _id: ROOM, type: "group", name: "Team", members: [ben, cara, asha], admins: ["u-ben"], unreadCount: 0, hasUnread: false }],
                }),
            ),
            http.get(`${API}/message/get-messages/${ROOM}`, () => HttpResponse.json({ messages, nextCursor: null, hasMore: false })),
            http.patch(`${API}/message/markasread`, () => {
                reads += 1;
                return HttpResponse.json({ success: true, updated: [] });
            }),
            http.post(`${API}/message/create`, async ({ request }) => {
                const body = (await request.json()) as { text: string };
                sent.push(body);
                return HttpResponse.json({ data: message("m-new", body.text, asha) }, { status: 201 });
            }),
            http.get(`${API}/board/room/${ROOM}`, () => HttpResponse.json({ boards })),
            http.post(`${API}/board/room/${ROOM}`, async ({ request }) => {
                const { orLatest } = (await request.json()) as { orLatest?: boolean };
                if (orLatest && boards.length > 0) return HttpResponse.json({ board: boards[0] });
                boards = [make(NEW, "Board 1"), ...boards];
                return HttpResponse.json({ board: boards[0] }, { status: 201 });
            }),
        );
    });

    const openBoard = async () => {
        render();
        await screen.findAllByText("Hello");
        await press("Open the whiteboard");
        await screen.findByText(`Canvas of ${PLAN}`);
    };

    it("open the latest one over the chat, and go back to it", async () => {
        await openBoard();
        expect(address()).toBe(`/chat/${ROOM}?board=${PLAN}`);
        screen.getAllByText("Opening the whiteboard...");
        goesLive(me.id);
        expect(screen.queryByText("Opening the whiteboard...")).toBeNull();
        screen.getByText("Only you are here");
        goesLive(me.id, "u-ben", "u-cara");
        screen.getByText("With Ben and Cara");
        expect(board().nameOf("u-ben")).toBe("Ben");

        await press("Back to the chat");
        expect(panel()).toBeNull();
        expect(address()).toBe(`/chat/${ROOM}`);
    });

    it("make the first one of a chat", async () => {
        boards = [];
        render();
        await screen.findAllByText("Hello");
        await press("Open the whiteboard");
        await screen.findByText(`Canvas of ${NEW}`);
        await screen.findByRole("button", { name: "Board 1: other boards and options" });
    });

    it("say so when they can't be opened, and try again", async () => {
        let isBroken = true;
        server.use(
            http.post(`${API}/board/room/${ROOM}`, () =>
                isBroken ? HttpResponse.json({ message: "The server is tired" }, { status: 500 }) : HttpResponse.json({ board: boards[0] }),
            ),
        );
        render(`/chat/${ROOM}?board=latest`);
        await screen.findByText("The server is tired");
        isBroken = false;
        await press("Try again");
        await screen.findByText(`Canvas of ${PLAN}`);
    });

    it("keep the board in view while the connection is lost", async () => {
        await openBoard();
        goesLive(me.id);
        act(() => board().onState("offline"));
        screen.getByText(/Keep drawing/);
        screen.getByText("Reconnecting...");
        screen.getByText(`Canvas of ${PLAN}`);
        act(() => board().onState("live"));
        expect(screen.queryByText(/Keep drawing/)).toBeNull();
    });

    it("can be switched, made, renamed and sent to the chat", async () => {
        const renamed = vi.fn();
        server.use(
            http.patch(`${API}/board/${NEW}`, async ({ request }) => {
                renamed(await request.json());
                boards = boards.map((item) => (item._id === NEW ? { ...item, name: "Sprint" } : item));
                return HttpResponse.json({ board: boards[0] });
            }),
        );
        await openBoard();
        const openMenu = async (name: string) => userEvent.click(await screen.findByRole("button", { name: `${name}: other boards and options` }));

        await openMenu("Plan");
        await press(/^Login flow/);
        await screen.findByText(`Canvas of ${LOGIN}`);
        await openMenu("Login flow");
        // Made by someone else, and Asha isn't an admin of this group.
        expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();

        await press("New board");
        await screen.findByText(`Canvas of ${NEW}`);
        await openMenu("Board 1");
        await press("Rename");
        const field = screen.getByLabelText("Name of the board");
        await userEvent.clear(field);
        await userEvent.type(field, "Sprint{Enter}");
        await openMenu("Sprint");
        expect(renamed).toHaveBeenCalledWith({ name: "Sprint" });

        await press("Send link to the chat");
        await waitFor(() => expect(sent).toHaveLength(1));
        const link = `${window.location.origin}/chat/${ROOM}?board=${NEW}`;
        expect(sent[0].text).toBe(`Whiteboard "Sprint": ${link}`);

        // Going back leads to the chat, not through the other boards.
        await press("Back to the chat");
        expect(address()).toBe(`/chat/${ROOM}`);
        await userEvent.click(await screen.findByRole("link", { name: "Open the whiteboard" }));
        await screen.findByText(`Canvas of ${NEW}`);
        await press("Back to the chat");
        expect(address()).toBe(`/chat/${ROOM}`);
    });

    it("are deleted after a question, and close for everyone", async () => {
        const deleted = vi.fn();
        server.use(
            http.delete(`${API}/board/${PLAN}`, () => {
                deleted();
                return HttpResponse.json({});
            }),
        );
        await openBoard();
        await userEvent.click(await screen.findByRole("button", { name: /^Plan: other boards/ }));
        await press("Delete");
        const question = screen.getByRole("alertdialog", { name: 'Delete "Plan"?' });
        expect(deleted).not.toHaveBeenCalled();
        await userEvent.click(within(question).getByRole("button", { name: "Delete" }));
        await waitFor(() => expect(deleted).toHaveBeenCalled());
        act(() => board().onClosed("deleted"));
        await screen.findByText("This board was deleted");
        expect(panel()).toBeNull();
    });

    it("show in the chat who is on one, and lead there", async () => {
        render();
        await screen.findAllByText("Hello");
        await waitFor(() => expect(screen.queryByText("On the whiteboard")).toBeNull());
        const tell = (...ids: string[]) =>
            fakeSocket.receive("board:people", { boardId: LOGIN, roomId: ROOM, people: ids.map((id) => ({ socketId: id, id })) });
        await waitFor(() => {
            tell("u-ben", "u-cara", me.id);
            expect(screen.getByText("Ben and Cara")).toBeTruthy();
        });
        await press("Join");
        await screen.findByText(`Canvas of ${LOGIN}`);
        tell();
        expect(screen.queryByText("On the whiteboard")).toBeNull();
    });

    it("don't take new messages as read while they cover the chat", async () => {
        await openBoard();
        goesLive(me.id);
        await waitFor(() => expect(reads).toBeGreaterThan(0));
        const before = reads;
        fakeSocket.receive("receive_message", message("m-2", "Look at the chat"));
        await screen.findByRole("button", { name: "Back to the chat, 1 new" });
        expect(reads).toBe(before);
        await press("Back to the chat, 1 new");
        await waitFor(() => expect(reads).toBe(before + 1));
    });

    it("move to where someone points", async () => {
        await openBoard();
        goesLive(me.id, "u-ben");
        const goTo = vi.fn(() => false);
        act(() => {
            board().handle.current = { goTo };
        });
        await press("Go to where Ben is");
        expect(goTo).toHaveBeenCalledWith("u-ben");
        await screen.findByText("Ben hasn't pointed at anything yet");
    });
});
