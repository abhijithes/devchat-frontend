import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";

signIn();
const { default: DetailedTaskView } = await import("./DetailedTaskView");

describe("comments on a task", () => {
    let comments: { _id: string; comment: string; creator: object; createdAt: string }[];
    let works: boolean;
    const own = (_id: string, comment: string) => ({ _id, comment, creator: { ...me, _id: me.id }, createdAt: "2026-01-01" });

    beforeEach(() => {
        signIn();
        works = true;
        comments = [own("c-1", "First"), own("c-2", "Second")];
        server.use(
            // Without an assignee, as after that person removed their account
            http.get(`${API}/tickets/projects/task/t-1`, () =>
                HttpResponse.json({ ticket: { _id: "t-1", taskId: "T-1", name: "Fix menu", status: "not-started", priority: "urgent", documents: [], comments } })
            ),
            http.post(`${API}/tickets/task/t-1/comments`, async ({ request }) => {
                if (!works) return HttpResponse.error();
                comments = [...comments, own("c-3", ((await request.json()) as { commentContent: string }).commentContent)];
                return HttpResponse.json({}, { status: 201 });
            }),
            http.patch(`${API}/tickets/task/t-1/comments/:id`, async ({ request, params }) => {
                const { commentContent } = (await request.json()) as { commentContent: string };
                comments = comments.map((item) => (item._id === params.id ? { ...item, comment: commentContent } : item));
                return HttpResponse.json({});
            })
        );
    });

    const field = () => screen.getByPlaceholderText("Type a comment...") as HTMLTextAreaElement;

    it("open with their text when edited", async () => {
        renderApp(<DetailedTaskView id="t-1" />);
        await screen.findByText("Second", { selector: "p" });
        const edit = screen.getAllByTestId("EditDocumentIcon");
        await userEvent.click(edit[0]);
        expect(field().value).toBe("First");
        await userEvent.click(edit[1]);
        expect(field().value).toBe("Second");

        await userEvent.type(field(), " try");
        await userEvent.click(screen.getByRole("button", { name: "Update" }));
        await screen.findByText("Second try", { selector: "p" });
        expect(field().value).toBe("");
    });

    it("keep their text when they can't be saved", async () => {
        works = false;
        renderApp(<DetailedTaskView id="t-1" />);
        await userEvent.click(await screen.findByRole("button", { name: "New" }));
        await userEvent.type(field(), "Third");
        await userEvent.click(screen.getByRole("button", { name: "Post" }));
        await screen.findByText("Failed to add comment");
        expect(field().value).toBe("Third");

        works = true;
        await userEvent.click(screen.getByRole("button", { name: "Post" }));
        await screen.findByText("Third", { selector: "p" });
        await waitFor(() => expect(field().value).toBe(""));
    });
});
