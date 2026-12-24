import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import { getUserPublicInfo } from "../../utils/token";
import Profile from "./profile";

const project = (_id: string, name: string) => ({ _id, name, description: "", updatedAt: "2026-01-01" });
const user = {
    _id: me.id,
    firstName: "Asha",
    lastName: "Nair",
    email: me.email,
    about: "Hi",
    socials: [],
    createdAt: "2026-01-01",
    pinnedProjects: [
        { _id: "pin-1", role: "manager", project: project("p-1", "Site") },
        { _id: "pin-2", role: "member", project: null },
    ],
    createdProjects: [project("p-2", "Notes")],
    assignedProjects: [project("p-1", "Site")],
};

describe("the profile", () => {
    let answer: () => Response;

    beforeEach(() => {
        signIn(`x.${btoa(JSON.stringify({ id: me.id }))}.x`);
        // As the server answers: without the project lists, and with the pins as ids
        const saved = {
            ...user,
            firstName: "Ashwini",
            pinnedProjects: [{ _id: "pin-1", role: "manager", project: "p-1" }],
            createdProjects: undefined,
            assignedProjects: undefined,
        };
        answer = () => HttpResponse.json(saved);
        server.use(
            http.get(`${API}/users/${me.id}`, () => HttpResponse.json(user)),
            http.patch(`${API}/users/update/${me.id}`, () => answer())
        );
    });

    const save = async () => {
        renderApp(<Profile />);
        await userEvent.click(await screen.findByRole("button", { name: /Save/ }));
    };

    it("keeps the session and the project lists after saving", async () => {
        await save();
        await screen.findByText("Profile saved");
        expect(getUserPublicInfo()).toMatchObject({ id: me.id, firstName: "Ashwini" });

        await screen.findByText("Site");
        await userEvent.click(screen.getByTitle("customize pinned projects"));
        await waitFor(() => expect(screen.getByText("Edit pinned projects")).toBeTruthy());
        screen.getByText("Notes");
    });

    it("says when saving failed, and keeps what was typed", async () => {
        answer = () => HttpResponse.json({}, { status: 500 });
        await save();
        await screen.findByText(/couldn't be saved/);
        expect(getUserPublicInfo()).toMatchObject({ id: me.id, firstName: "Asha" });
    });

    it("keeps a pin that was chosen before searching", async () => {
        let sent: unknown;
        server.use(
            http.put(`${API}/users/${me.id}/updatePinnedProject`, async ({ request }) => {
                sent = await request.json();
                return HttpResponse.json({});
            })
        );
        renderApp(<Profile />);
        await userEvent.click(await screen.findByTitle("customize pinned projects"));
        await userEvent.click(screen.getByRole("checkbox", { name: "Notes" }));
        await userEvent.type(screen.getByRole("textbox", { name: "Search your projects" }), "zzz");
        await userEvent.click(screen.getByRole("button", { name: "Save pins" }));
        await waitFor(() =>
            expect(sent).toEqual({
                projects: [
                    { project: "p-1", role: "member" },
                    { project: "p-2", role: "owner" },
                ],
            })
        );
    });
});
