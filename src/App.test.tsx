import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "./components/error-boundary/ErrorBoundary";
import { renderApp, signIn } from "./test/helpers";
import { API, server } from "./test/server";

signIn();
const { default: App } = await import("./App");

describe("addresses", () => {
    let changes: unknown[];
    const task = { id: "p-1", user: "u-me", title: "Pay rent", description: "By noon", completed: false, priority: "high", dueDate: "2026-12-30T00:00:00.000Z", createdAt: 1 };

    beforeEach(() => {
        signIn();
        changes = [];
        server.use(
            http.get(`${API}/projects/projectNames`, () => HttpResponse.json({ projects: [], assignedProjects: [] })),
            http.get(`${API}/personal-tasks`, () => HttpResponse.json([task])),
            http.put(`${API}/personal-tasks/p-1`, async ({ request }) => {
                changes.push(await request.json());
                return HttpResponse.json({ ...task, dueDate: undefined, description: "" });
            })
        );
        // The app asks for notifications, which this browser doesn't have.
        vi.stubGlobal("Notification", { permission: "denied" });
    });

    it("include the personal tasks that a reminder links to, where a due date can be removed", async () => {
        renderApp(<App />, "/personal-tasks");
        // The page, and the panel that waits beside it
        const page = (await screen.findAllByText("Pay rent"))[0].closest("main")!;
        expect(page).toBeTruthy();

        await userEvent.click(page.querySelector('[aria-label="Edit"]')!);
        const field = (name: string) => page.querySelector<HTMLElement>(name)!;
        await userEvent.click(field('[aria-label="Clear date"]'));
        await userEvent.clear(field("textarea"));
        await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
        await waitFor(() => expect(changes).toEqual([{ title: "Pay rent", description: "", priority: "high", dueDate: null }]));
    });

    it("open the password reset without a login, from the login page", async () => {
        localStorage.clear();
        renderApp(<App />, "/login");
        await userEvent.type(await screen.findByPlaceholderText("Email"), "asha@example.com");
        await userEvent.click(screen.getByRole("link", { name: "Forgot password?" }));
        const email = (await screen.findByLabelText("Email")) as HTMLInputElement;
        expect(screen.getByText("Reset password")).toBeTruthy();
        expect(email.value).toBe("asha@example.com");
    });

    it("that don't exist say so", async () => {
        renderApp(<App />, "/nowhere");
        await screen.findByText("This page doesn't exist");
        expect(screen.getByRole("link", { name: "Go to your projects" })).toBeTruthy();
    });
});

describe("a screen that fails", () => {
    it("shows a message and doesn't take the rest with it", async () => {
        vi.spyOn(console, "error").mockReturnValue();
        const Broken = () => {
            throw new Error("broken");
        };
        const Page = () => {
            const [path, setPath] = useState("/broken");
            return (
                <>
                    <button onClick={() => setPath("/fine")}>Go on</button>
                    <ErrorBoundary resetKey={path}>{path === "/broken" ? <Broken /> : <p>Fine</p>}</ErrorBoundary>
                </>
            );
        };
        renderApp(<Page />);
        screen.getByText("Something went wrong here");
        await userEvent.click(screen.getByRole("button", { name: "Go on" }));
        screen.getByText("Fine");
    });
});
