import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import { fakeSocket } from "../../test/socket";
import type { CallNotes, CallSuggestion } from "../../types/call";
import { dayFromNow } from "../../utils/date";

signIn();
const { UsersInChatProvider } = await import("../../contexts/chatListContext");
const { SocketBaseProvider } = await import("../../contexts/SocketBaseContext");
const { CallProvider } = await import("../../contexts/CallContext");
const { default: ChatWindow } = await import("../../pages/chats-window/ChatWindow");
const { default: ChatLayout } = await import("../../layouts/ChatLayout");

const asha = { _id: me.id, firstName: "Asha", lastName: "Nair", email: me.email };
const ben = { _id: "u-ben", firstName: "Ben", lastName: "Roy", email: "ben@example.com" };

const suggestion = (_id: string, more: Partial<CallSuggestion> = {}): CallSuggestion => ({
    _id,
    name: "Fix the login page",
    details: "It goes blank on a phone.",
    assignee: ben,
    dueDate: dayFromNow(3),
    isSkipped: false,
    task: null,
    ...more,
});

describe("the notes of a call in the chat", () => {
    let notes: Partial<CallNotes> | undefined;
    let role: string;
    let saved: Record<string, unknown>[];
    let skipped: unknown[];

    beforeEach(() => {
        signIn();
        role = "manager";
        saved = [];
        skipped = [];
        notes = { state: "ready", summary: "They talked about the login page.", points: ["It goes live on Friday."], suggestions: [suggestion("s-1")] };
        server.use(
            http.get(`${API}/chat/chat-list`, () =>
                HttpResponse.json({ chats: [{ _id: "room-g", type: "group", name: "Team", members: [ben, asha], admins: [me.id], unreadCount: 0, hasUnread: false }] })
            ),
            http.get(`${API}/message/get-messages/room-g`, () => HttpResponse.json({ messages: [], nextCursor: null, hasMore: false })),
            http.get(`${API}/projects/projectNames`, () =>
                HttpResponse.json({ projects: [], assignedProjects: [{ _id: "p-site", name: "Site", role }] })
            ),
            http.get(`${API}/call/call-log/room-g`, () =>
                HttpResponse.json({
                    callLogs: [
                        {
                            _id: "c-1", callId: "g-1", roomId: "room-g", kind: "audio", isGroup: true, callerId: ben, people: [ben._id, me.id],
                            direction: "outgoing", status: "connected", durationSec: 90, startedAt: "2027-01-02T10:00:00Z", endedAt: "2027-01-02T10:01:30Z",
                            ...(notes && { notes: { _id: "n-1", points: [], suggestions: [], gaps: 0, wasIn: true, ...notes } }),
                        },
                    ],
                    nextCursor: null,
                    hasMore: false,
                })
            ),
            http.get(`${API}/tickets/projects/p-site/tasks/new`, () => HttpResponse.json({ taskId: "WEB-15", members: [asha, ben] })),
            http.post(`${API}/tickets/projects/p-site/tasks`, async ({ request }) => {
                saved.push((await request.json()) as Record<string, unknown>);
                notes = { ...notes, suggestions: [suggestion("s-1", { task: { id: "t-1" } })] };
                return HttpResponse.json({ task: { _id: "t-1" } }, { status: 201 });
            }),
            http.patch(`${API}/call/notes/n-1/suggestions/:id`, async ({ request }) => {
                const { isSkipped } = (await request.json()) as { isSkipped: boolean };
                skipped.push(isSkipped);
                notes = { ...notes, suggestions: [suggestion("s-1", { isSkipped })] };
                return HttpResponse.json({ isSkipped });
            })
        );
    });

    const show = async () => {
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
            "/chat/room-g",
        );
        return screen.findByRole("region", { name: "Call notes" });
    };
    const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));

    it("make a suggestion into a task with what was said", async () => {
        const card = await show();
        within(card).getByText("They talked about the login page.");
        within(card).getByText("It goes live on Friday.");
        within(card).getByText("Ben Roy");

        await press("Add task: Fix the login page");
        const form = await screen.findByRole("dialog", { name: "Create task" });
        within(form).getByText(/^From the call, 2 Jan/);
        await screen.findByText("Required, WEB-15");
        await userEvent.click(within(form).getByRole("button", { name: "Create task" }));
        await waitFor(() => expect(saved).toHaveLength(1));
        expect(saved[0]).toEqual({
            suggestion: { notesId: "n-1", id: "s-1" },
            name: "Fix the login page",
            description: "It goes blank on a phone.",
            documents: [],
            assignee: { _id: "u-ben", email: ben.email },
            dueDate: dayFromNow(3),
            priority: "required",
            status: "not-started",
            taskId: "WEB-15",
        });
        await within(card).findByText("Task created");
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Create task" })).toBeNull());
        expect(screen.queryByRole("button", { name: /^Add task/ })).toBeNull();
    });

    it("let someone skip a suggestion, and bring it back", async () => {
        await show();
        await press("Skip: Fix the login page");
        await press("Bring back: Fix the login page");
        await screen.findByRole("button", { name: "Skip: Fix the login page" });
        expect(skipped).toEqual([true, false]);
    });

    it("offer less to someone who wasn't in the call and manages no project", async () => {
        role = "member";
        notes = { ...notes, wasIn: false };
        const card = await show();
        within(card).getByText("Someone who owns or manages a project can add these to it.");
        expect(within(card).queryAllByRole("button")).toEqual([]);
    });

    it("come while the chat is open", async () => {
        notes = { state: "writing" };
        const card = await show();
        within(card).getByText(/Writing the notes/);
        notes = { state: "failed" };
        fakeSocket.receive("call_notes", { roomId: "room-g", callId: "g-1" });
        await within(card).findByText("The summary couldn't be written.");

        server.use(
            http.post(`${API}/call/notes/n-1/retry`, () => {
                notes = { state: "ready", summary: "All good.", gaps: 1 };
                return HttpResponse.json({}, { status: 202 });
            })
        );
        await press("Try again");
        await within(card).findByText("All good.");
        within(card).getByText(/Some of what was said is missing/);
    });

    it("show everything that was said, one part for each time someone spoke", async () => {
        server.use(
            http.get(`${API}/call/notes/n-1/lines`, () =>
                HttpResponse.json({
                    lines: [
                        { user: ben, at: 1, text: "Login page" },
                        { user: ben, at: 9, text: "എന്തായി?" },
                        { user: null, at: 75, text: "Done" },
                    ],
                })
            )
        );
        await show();
        await press("Read everything that was said");
        const text = await screen.findByRole("dialog", { name: "What was said" });
        const parts = await within(text).findAllByRole("listitem");
        expect(parts.map((part) => part.textContent)).toEqual(["BBen Roy00:01Login page എന്തായി?", "?Someone01:15Done"]);
    });

    it("can be deleted", async () => {
        let isDeleted = false;
        server.use(
            http.delete(`${API}/call/notes/n-1`, () => {
                isDeleted = true;
                notes = undefined;
                return HttpResponse.json({});
            })
        );
        await show();
        await press("Delete these notes");
        expect(isDeleted).toBe(false);
        await press("Remove");
        await waitFor(() => expect(screen.queryByRole("region", { name: "Call notes" })).toBeNull());
        expect(isDeleted).toBe(true);
    });
});
