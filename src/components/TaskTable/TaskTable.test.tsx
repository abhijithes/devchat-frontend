import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import TaskTable from "./TaskTable";

const person = { _id: "u-1", email: "ben@example.com", firstName: "Ben", lastName: "Roy", profilePicture: "" };

const answerWith = (userRole: string) =>
    server.use(
        http.get(`${API}/tickets/projects/p-1/tasks/search`, () =>
            HttpResponse.json({
                project: { name: "Site", createdAt: "2026-01-01", updatedAt: "2026-01-01", createdBy: person },
                data: [
                    { _id: "t-1", taskId: "T-1", name: "Fix menu", priority: "urgent", status: "not-started", assignee: person, assigner: person },
                ],
                members: [person],
                userRole,
                totalTasks: 1,
                totalPages: 1,
            })
        )
    );

describe("the task table", () => {
    beforeEach(() => signIn());

    it("lets a member change the status, but not create, edit or delete", async () => {
        answerWith("member");
        let sent: unknown;
        server.use(
            http.patch(`${API}/tickets/projects/p-1/tasks/t-1`, async ({ request }) => {
                sent = await request.json();
                return HttpResponse.json({});
            })
        );
        renderApp(<TaskTable projectId="p-1" />);

        const [status] = await screen.findAllByDisplayValue("Not started");
        for (const name of ["New Task", "Edit", "Delete"]) expect(screen.queryAllByRole("button", { name })).toEqual([]);

        await userEvent.selectOptions(status, "in-progress");
        await waitFor(() => expect(sent).toEqual({ status: "in-progress" }));
    });

    it.each(["manager", "owner"])("offers all of it to the %s", async (role) => {
        answerWith(role);
        renderApp(<TaskTable projectId="p-1" />);
        await screen.findByRole("button", { name: "New Task" });
        for (const name of ["Edit", "Delete"]) expect(screen.getAllByRole("button", { name }).length).toBeGreaterThan(0);
    });
});
