import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { me, renderApp, stubLocation } from "../test/helpers";
import { API, server } from "../test/server";
import ForgotPassword from "./ForgotPassword";

const type = async (label: string, text: string) => {
    await userEvent.clear(screen.getByLabelText(label));
    await userEvent.type(screen.getByLabelText(label), text);
};
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("a forgotten password", () => {
    let asked: unknown[];
    let tries: { code: string }[];

    beforeEach(() => {
        asked = [];
        tries = [];
        server.use(
            http.post(`${API}/users/password/forgot`, async ({ request }) => {
                asked.push(await request.json());
                return HttpResponse.json({ message: "ok" });
            }),
            http.post(`${API}/users/password/reset`, async ({ request }) => {
                const body = (await request.json()) as { code: string };
                tries.push(body);
                return body.code === "12345678"
                    ? HttpResponse.json({ token: "new-token", publicData: me })
                    : HttpResponse.json({ message: "This code isn't right." }, { status: 400 });
            })
        );
    });

    const askForCode = async () => {
        renderApp(<ForgotPassword />);
        await type("Email", me.email);
        await press("Send code");
        await screen.findByLabelText("Code");
    };

    it("is replaced with the mailed code, which signs the person in", async () => {
        const location = stubLocation("/forgot-password");
        await askForCode();
        expect(asked).toEqual([{ email: me.email }]);
        // Never says that the account exists
        expect(screen.getByText(/has an account/).textContent).toMatch(/^If asha@example.com has an account/);

        await type("Code", "11111111");
        await type("New password", "short");
        await type("Repeat new password", "short");
        await press("Save and sign in");
        screen.getByText("Please use at least 8 characters.");
        await type("New password", "long enough");
        await press("Save and sign in");
        screen.getByText("The two passwords don't match.");
        expect(tries).toEqual([]);

        await type("Repeat new password", "long enough");
        await press("Save and sign in");
        await screen.findByText("This code isn't right.");
        expect(location.assign).not.toHaveBeenCalled();

        await type("Code", "12345678");
        await press("Save and sign in");
        await waitFor(() => expect(location.assign).toHaveBeenCalledWith("/"));
        expect(tries.at(-1)).toEqual({ email: me.email, code: "12345678", password: "long enough" });
        expect(localStorage.getItem("token")).toBe("new-token");
    });

    it("can ask for a new code or go back to another email", async () => {
        await askForCode();
        await type("Code", "11111111");
        await press("Send a new code");
        await screen.findByText(/A new code is on its way/);
        expect(asked.length).toBe(2);
        expect((screen.getByLabelText("Code") as HTMLInputElement).value).toBe("");

        await press("Use another email");
        expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe(me.email);
    });

    it("says when too many codes were asked for", async () => {
        const message = "Too many codes requested. Please try again in 15 minutes.";
        server.use(http.post(`${API}/users/password/forgot`, () => HttpResponse.json({ message }, { status: 429 })));
        renderApp(<ForgotPassword />);
        await type("Email", me.email);
        await press("Send code");
        await screen.findByText(message);
        expect(screen.queryByLabelText("Code")).toBeNull();
    });
});
