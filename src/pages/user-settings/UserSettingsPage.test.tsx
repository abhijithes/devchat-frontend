import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { me, renderApp, signIn, stubLocation } from "../../test/helpers";
import { API, server } from "../../test/server";
import { applyTheme, watchTheme } from "../../utils/theme";
import UserSettingsPage from "./UserSettingsPage";

const plan = { usesGoogle: false, handedOver: [{ name: "Site", newOwner: "Ben Roy" }], deleted: ["Notes"] };

describe("the settings", () => {
    beforeEach(() => {
        signIn();
        server.use(
            http.get(`${API}/users/${me.id}`, () => HttpResponse.json({ showActiveStatus: true })),
            http.get(`${API}/users/${me.id}/removal`, () => HttpResponse.json(plan))
        );
    });

    it("change the theme at once and remember it", async () => {
        let systemIsDark = false;
        let systemChanged = () => {};
        vi.stubGlobal("matchMedia", () => ({
            get matches() {
                return systemIsDark;
            },
            addEventListener: (_event: string, listener: () => void) => (systemChanged = listener),
        }));
        const shown = () => document.documentElement.dataset.theme;
        applyTheme();
        watchTheme();
        expect(shown()).toBe("light");

        const { unmount } = renderApp(<UserSettingsPage />);
        await userEvent.selectOptions(screen.getByLabelText("Theme"), "Dark");
        expect(shown()).toBe("dark");
        unmount();
        renderApp(<UserSettingsPage />);
        expect((screen.getByLabelText("Theme") as HTMLSelectElement).value).toBe("dark");

        await userEvent.selectOptions(screen.getByLabelText("Theme"), "System Default");
        expect(shown()).toBe("light");
        systemIsDark = true;
        act(() => systemChanged());
        expect(shown()).toBe("dark");
    });

    it("save the active status, and say when that fails", async () => {
        const saved: unknown[] = [];
        let answer: object = { showActiveStatus: false };
        server.use(
            http.patch(`${API}/users/update/${me.id}`, async ({ request }) => {
                saved.push(await request.json());
                return HttpResponse.json(answer);
            })
        );
        renderApp(<UserSettingsPage />);
        const box = screen.getByLabelText("Show me as active to other users") as HTMLInputElement;
        await waitFor(() => expect(box.disabled).toBe(false));
        await userEvent.click(box);
        await waitFor(() => expect(box.disabled).toBe(false));
        expect([saved, box.checked]).toEqual([[{ showActiveStatus: false }], false]);

        // A server that doesn't know the setting answers without it.
        answer = {};
        await userEvent.click(box);
        await screen.findByText(/couldn't be changed/);
        expect(box.checked).toBe(false);
    });

    it("change the password, and go on with the new session", async () => {
        const tries: unknown[] = [];
        server.use(
            http.patch(`${API}/users/${me.id}/password`, async ({ request }) => {
                const body = (await request.json()) as { password: string };
                tries.push(body);
                return body.password === "right"
                    ? HttpResponse.json({ token: "new-token", publicData: me })
                    : HttpResponse.json({ message: "Wrong password" }, { status: 403 });
            })
        );
        renderApp(<UserSettingsPage />);
        await userEvent.click(screen.getByRole("button", { name: "Change Password" }));
        const field = (name: string | RegExp) => screen.getByLabelText(name);
        const save = screen.getByRole("button", { name: "Change password" }) as HTMLButtonElement;

        await userEvent.type(field("Current password"), "wrong");
        await userEvent.type(field(/^New password/), "short");
        await userEvent.type(field("Repeat new password"), "short");
        screen.getByText("Please use at least 8 characters.");
        await userEvent.type(field(/^New password/), "-no-more");
        await userEvent.type(field("Repeat new password"), "-no-less");
        screen.getByText("The two passwords don't match.");
        expect(save.disabled).toBe(true);
        await userEvent.clear(field("Repeat new password"));
        await userEvent.type(field("Repeat new password"), "short-no-more");
        await userEvent.click(save);
        await screen.findByText("Wrong password");
        expect(localStorage.getItem("token")).toBe("token-of-asha");

        await userEvent.clear(field("Current password"));
        await userEvent.type(field("Current password"), "right{Enter}");
        await screen.findByText(/Your password was changed/);
        expect(localStorage.getItem("token")).toBe("new-token");
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(tries).toEqual([
            { password: "wrong", newPassword: "short-no-more" },
            { password: "right", newPassword: "short-no-more" },
        ]);
    });

    it("remove the account only after a warning, a tick and the right password", async () => {
        const location = stubLocation("/settings");
        const tries: unknown[] = [];
        server.use(
            http.delete(`${API}/users/${me.id}`, async ({ request }) => {
                const body = (await request.json()) as { password: string };
                tries.push(body);
                return body.password === "right"
                    ? HttpResponse.json({ message: "Account removed" })
                    : HttpResponse.json({ message: "Wrong password" }, { status: 403 });
            })
        );
        renderApp(<UserSettingsPage />);
        await userEvent.click(screen.getByRole("button", { name: "Remove Account" }));
        await screen.findByText(/Site \(Ben Roy\)/);
        screen.getByText(/deleted with their tasks and files.*Notes/);

        const confirm = screen.getByRole("button", { name: "Remove my account" }) as HTMLButtonElement;
        await userEvent.type(screen.getByLabelText("Your password"), "wrong");
        expect(confirm.disabled).toBe(true);
        await userEvent.click(screen.getByLabelText(/can't be undone/));
        await userEvent.click(confirm);
        await screen.findByText("Wrong password");
        expect(localStorage.getItem("token")).toBeTruthy();

        await userEvent.clear(screen.getByLabelText("Your password"));
        await userEvent.type(screen.getByLabelText("Your password"), "right{Enter}");
        await waitFor(() => expect(location.assign).toHaveBeenCalledWith("/login"));
        expect(tries).toEqual([{ password: "wrong" }, { password: "right" }]);
        expect(localStorage.getItem("token")).toBeNull();
    });

    it("don't offer the removal when the server can't do it", async () => {
        server.use(http.get(`${API}/users/${me.id}/removal`, () => new HttpResponse(null, { status: 404 })));
        renderApp(<UserSettingsPage />);
        await userEvent.click(screen.getByRole("button", { name: "Remove Account" }));
        await screen.findByText(/isn't available right now/);
        expect(screen.queryByRole("button", { name: "Remove my account" })).toBeNull();
    });
});
