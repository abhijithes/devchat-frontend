import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Link, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import { fakeSocket } from "../../test/socket";
import type { TaskSource } from "../../types/task";
import { dayFromNow } from "../../utils/date";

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
const dan = person("u-dan", "Dan", "Fox");

const TEXT = "The login page crashes. It goes blank on my phone.";
const message = (_id: string, fields: object = {}) => ({
    _id,
    text: TEXT,
    senderId: ben,
    roomId: "room-g",
    messageType: "text",
    files: [],
    readby: [],
    createdAt: "2026-12-29T10:24:00Z",
    ...fields,
});

const render = (path = "/chat/room-g") =>
    renderApp(
        <UsersInChatProvider>
            <SocketBaseProvider>
                <CallProvider>
                    <Routes>
                        <Route element={<ChatLayout />}>
                            <Route path="/chat" element={<p>Select a Chat</p>} />
                            <Route path="/chat/:id" element={<ChatWindow />} />
                        </Route>
                        <Route path="/project" element={<Link to="/chat/room-g?message=m-1">To the message</Link>} />
                    </Routes>
                </CallProvider>
            </SocketBaseProvider>
        </UsersInChatProvider>,
        path
    );

const options = async () => userEvent.click((await screen.findAllByRole("button", { name: "Message options" }))[0]);
const choose = async (option: string) => {
    await options();
    // It is there once the projects are loaded.
    await userEvent.click(await screen.findByRole("menuitem", { name: option }));
};
const chooseAssignee = async (name: RegExp) => {
    const button = () => screen.getByRole<HTMLButtonElement>("button", { name: /^Who is it for/ });
    await waitFor(() => expect(button().disabled).toBe(false));
    await userEvent.click(button());
    await press(name);
};
// Long enough for the projects to be loaded
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 100)));
const press = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const createButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Create task" });

describe("a chat message and its task", () => {
    let messages: ReturnType<typeof message>[];
    let saved: unknown[];
    let source: TaskSource | undefined;

    const answerProjects = (site: string, mobile: string) =>
        server.use(
            http.get(`${API}/projects/projectNames`, () =>
                HttpResponse.json({
                    projects: [],
                    assignedProjects: [
                        { _id: "p-site", name: "Site", role: site },
                        { _id: "p-app", name: "Mobile", role: mobile },
                    ],
                })
            )
        );

    beforeEach(() => {
        signIn();
        messages = [message("m-1")];
        saved = [];
        source = undefined;
        answerProjects("manager", "member");
        server.use(
            http.get(`${API}/chat/chat-list`, () =>
                HttpResponse.json({
                    chats: [
                        { _id: "room-g", type: "group", name: "Team", members: [ben, dan, asha], admins: [me.id], unreadCount: 0, hasUnread: false },
                    ],
                })
            ),
            http.get(`${API}/message/get-messages/room-g`, () => HttpResponse.json({ messages, nextCursor: null, hasMore: false })),
            http.get(`${API}/tickets/projects/p-site/tasks/new`, () =>
                HttpResponse.json({ taskId: "WEB-15", members: [asha, ben, cara] })
            ),
            http.get(`${API}/tickets/projects/p-app/tasks/new`, () => HttpResponse.json({ taskId: "", members: [asha, dan] })),
            http.post(`${API}/tickets/projects/:id/tasks`, async ({ request, params }) => {
                saved.push([params.id, await request.json()]);
                return HttpResponse.json({ task: { _id: "t-1" } }, { status: 201 });
            }),
            http.get(`${API}/tickets/projects/task/t-1`, () =>
                HttpResponse.json({
                    ticket: { _id: "t-1", taskId: "WEB-15", name: "Fix it", status: "not-started", priority: "required", documents: [], comments: [], source },
                })
            )
        );
    });
    afterEach(() => vi.useRealTimers());

    it("is filled in from the message, and leaves a tag that opens the task", async () => {
        render();
        await choose("Create task");
        // With one project to choose, it is chosen already.
        expect(field("Task name").value).toBe("The login page crashes");
        expect(field("Details").value).toBe(TEXT);
        expect(screen.getByText(/Everyone in Site can read this/)).toBeTruthy();
        expect(createButton().disabled).toBe(true);

        await screen.findByText("Required, WEB-15");
        await press(/^Who is it for/);
        const names = (group: string) =>
            within(screen.getByRole("group", { name: group })).getAllByRole("button").map((button) => button.textContent);
        expect(names("In this chat")).toEqual(["AAsha Nair (you)asha@example.com", "BBen Royben@example.com"]);
        expect(names("Also in Site")).toEqual(["CCara Leecara@example.com"]);
        expect(screen.getByRole<HTMLButtonElement>("button", { name: /Dan Fox/ }).disabled).toBe(true);

        await press(/Cara Lee/);
        await press("Tomorrow");
        await userEvent.click(createButton());

        await screen.findByText("WEB-15 was created in Site");
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Create task" })).toBeNull());
        expect(saved).toEqual([
            [
                "p-site",
                {
                    messageId: "m-1",
                    name: "The login page crashes",
                    description: TEXT,
                    documents: [],
                    assignee: { _id: "u-cara", email: "cara@example.com" },
                    dueDate: dayFromNow(1),
                    priority: "required",
                    status: "not-started",
                    taskId: "WEB-15",
                },
            ],
        ]);

        await press("Task created");
        await screen.findByRole("heading", { name: "Fix it" });
    });

    it("asks for the project when there are several, and for an ID when it has no number", async () => {
        answerProjects("owner", "manager");
        render();
        await choose("Create task");
        await press(/You own it/);
        await chooseAssignee(/Ben Roy/);
        await waitFor(() => expect(createButton().disabled).toBe(false));

        // Ben isn't in the other project.
        await press(/^Project/);
        await press(/You manage it/);
        expect((await screen.findByLabelText<HTMLInputElement>("Task ID")).value).toBe("");
        await chooseAssignee(/Dan Fox/);
        expect(createButton().disabled).toBe(true);
        await userEvent.type(field("Task ID"), "APP-1");
        await userEvent.click(createButton());
        await waitFor(() => expect(saved).toEqual([["p-app", expect.objectContaining({ taskId: "APP-1" })]]));
    });

    it("takes the files along, except those left out", async () => {
        const file = (name: string) => ({ url: `https://files.test/${name}`, public_id: name, originalName: name, type: "image" });
        messages = [message("m-1", { text: "", files: [file("one.png"), file("two.png")] })];
        render();
        await choose("Create task");
        expect(screen.getByText(/^From Ben's picture/)).toBeTruthy();
        expect(field("Task name").value).toBe("");

        await userEvent.type(field("Task name"), "Move the button");
        await press("Leave out one.png");
        await chooseAssignee(/Ben Roy/);
        await userEvent.click(createButton());
        await waitFor(() => expect(saved).toHaveLength(1));
        expect(saved[0]).toEqual([
            "p-site",
            expect.objectContaining({
                name: "Move the button",
                documents: [{ fileName: "two.png", originalName: "two.png", fileUrl: "https://files.test/two.png" }],
            }),
        ]);
    });

    it("keeps the form and says why when the task is refused", async () => {
        server.use(
            http.post(`${API}/tickets/projects/p-site/tasks`, () =>
                HttpResponse.json({ message: "This message already has a task" }, { status: 409 })
            )
        );
        render();
        await choose("Create task");
        await screen.findByText("Required, WEB-15");
        await chooseAssignee(/Ben Roy/);
        await userEvent.click(createButton());
        await screen.findByText("This message already has a task");
        expect(field("Task name").value).toBe("The login page crashes");
        expect(screen.queryByText("Task created")).toBeNull();
    });

    it("is not offered to someone who manages no project", async () => {
        answerProjects("member", "member");
        render();
        await options();
        await settle();
        expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Reply", "Forward", "Copy"]);
    });

    it("is not offered twice, and opens from the menu", async () => {
        messages = [message("m-1", { task: { id: "t-1" } })];
        render();
        await options();
        await settle();
        expect(screen.queryByRole("menuitem", { name: "Create task" })).toBeNull();
        await userEvent.click(screen.getByRole("menuitem", { name: "Open task" }));
        await screen.findByRole("heading", { name: "Fix it" });
    });

    it("can only be seen, not opened, by someone outside the project", async () => {
        messages = [message("m-1", { task: { id: null } })];
        render();
        await screen.findByText("Task created");
        expect(screen.queryByRole("button", { name: "Task created" })).toBeNull();
        await options();
        await settle();
        expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Reply", "Forward", "Copy"]);
    });

    it("shows live when someone else creates or deletes it", async () => {
        render();
        await screen.findAllByRole("button", { name: "Message options" });
        fakeSocket.receive("message_task", { id: "m-1", roomId: "room-g", task: { id: "t-1" } });
        await screen.findByRole("button", { name: "Task created" });
        fakeSocket.receive("message_task", { id: "m-1", roomId: "room-g", task: null });
        await waitFor(() => expect(screen.queryByText("Task created")).toBeNull());
    });

    it("opens the menu when a finger is held on the message, and not when it scrolls", async () => {
        render();
        const bubble = (await screen.findByText(TEXT, { selector: ".message *" })).closest(".message")!;
        vi.useFakeTimers();
        const hold = (moveTo: number) => {
            fireEvent.touchStart(bubble, { touches: [{ clientX: 50, clientY: 50 }] });
            fireEvent.touchMove(bubble, { touches: [{ clientX: 50, clientY: moveTo }] });
            act(() => vi.advanceTimersByTime(600));
            // False when the browser is told not to press what is under the finger
            return fireEvent.touchEnd(bubble);
        };
        expect(hold(90)).toBe(true);
        expect(screen.queryByRole("menu")).toBeNull();
        expect(hold(52)).toBe(false);
        expect(screen.getByRole("menu")).toBeTruthy();
    });

    describe("leads back", () => {
        const inChat: TaskSource = {
            canOpen: true,
            roomId: "room-g",
            messageId: "m-1",
            sender: ben,
            sentAt: "2026-12-29T10:24:00Z",
            chatName: "Team",
        };

        it("to the message, for someone in the chat", async () => {
            source = inChat;
            messages = [message("m-1", { task: { id: "t-1" } })];
            const scrolledTo: string[] = [];
            Element.prototype.scrollIntoView = function () {
                scrolledTo.push(this.id);
            };
            render("/chat/room-g?task=t-1");
            const link = await screen.findByRole("link", { name: /Ben Roy.*Open in chat/ });
            expect(link.textContent).toMatch(/Team, 29 Dec/);
            await userEvent.click(link);
            await waitFor(() => expect(scrolledTo).toContain("message-m-1"));
        });

        it("but not for someone outside it, or when the message is gone", async () => {
            source = { canOpen: false };
            const { unmount } = render("/chat/room-g?task=t-1");
            await screen.findByText("Only people in that chat can open it.");
            expect(screen.queryByRole("link", { name: /Open in chat/ })).toBeNull();
            unmount();

            source = { isDeleted: true };
            render("/chat/room-g?task=t-1");
            await screen.findByText("The chat message was deleted");
        });

        it("to a message that isn't loaded yet", async () => {
            const scrolledTo: string[] = [];
            Element.prototype.scrollIntoView = function () {
                scrolledTo.push(this.id);
            };
            server.use(
                http.get(`${API}/message/get-messages/room-g`, ({ request }) => {
                    const page = Number(new URL(request.url).searchParams.get("cursor") || 3);
                    return HttpResponse.json({
                        messages: [message(`m-${page}`, { text: `Message ${page}` })],
                        nextCursor: page > 1 ? `${page - 1}` : null,
                        hasMore: page > 1,
                    });
                })
            );
            render("/project");
            await userEvent.click(screen.getByRole("link", { name: "To the message" }));
            await waitFor(() => expect(scrolledTo).toContain("message-m-1"));
        });

        it("and says so when the message can't be found", async () => {
            render("/chat/room-g?message=m-gone");
            await screen.findByText("This message couldn't be found.");
        });
    });
});
