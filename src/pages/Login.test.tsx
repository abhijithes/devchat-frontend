import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { me, renderApp, stubLocation } from "../test/helpers";
import { API, server } from "../test/server";
import Login from "./Login";

const type = async (placeholder: string, text: string) => userEvent.type(screen.getByPlaceholderText(placeholder), text);
const press = async (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("logging in", () => {
    it("saves the session and loads the app from scratch", async () => {
        const location = stubLocation("/login");
        server.use(http.post(`${API}/users/login`, () => HttpResponse.json({ token: "new-token", publicData: me })));
        renderApp(<Login />);

        await type("Email", me.email);
        await type("Password", "secret");
        await press("Login");

        await screen.findByText("Login successful!");
        expect(localStorage.getItem("token")).toBe("new-token");
        expect(location.assign).toHaveBeenCalledWith("/");
    });

    it("shows the server's message when it is refused", async () => {
        const location = stubLocation("/login");
        server.use(
            http.post(`${API}/users/login`, () => HttpResponse.json({ message: "Wrong email or password" }, { status: 400 }))
        );
        renderApp(<Login />);

        await type("Email", me.email);
        await type("Password", "nope");
        await press("Login");

        await screen.findByText("Wrong email or password");
        expect(localStorage.getItem("token")).toBeNull();
        expect(location.assign).not.toHaveBeenCalled();
    });
});

describe("signing up", () => {
    const verifyEmail = async () => {
        await press("Sign up");
        await type("Email", "new@example.com");
        await press("Send OTP");
        await userEvent.type(await screen.findByPlaceholderText("Enter OTP"), "123456");
        await press("Verify OTP");
        await screen.findByText("Your OTP was verified successfully!");
    };

    it("sends the proof that the email was verified", async () => {
        let sent: unknown;
        server.use(
            http.post(`${API}/users/otp`, () => HttpResponse.json({ message: "sent" })),
            http.post(`${API}/users/verifyotp`, () => HttpResponse.json({ verificationToken: "proof" })),
            http.post(`${API}/users/register`, async ({ request }) => {
                sent = await request.json();
                return HttpResponse.json({}, { status: 201 });
            })
        );
        renderApp(<Login />);
        await verifyEmail();

        await type("First name", "New");
        await type("Last name", "Person");
        await type("Password", "secret");
        await type("Confirm password", "secret");
        await press("Create Account");

        await screen.findByText("Account created successfully!");
        expect(sent).toEqual({
            firstName: "New",
            lastName: "Person",
            email: "new@example.com",
            password: "secret",
            verificationToken: "proof",
        });
    });

    it("asks for a new code when the email changes", async () => {
        server.use(
            http.post(`${API}/users/otp`, () => HttpResponse.json({ message: "sent" })),
            http.post(`${API}/users/verifyotp`, () => HttpResponse.json({ verificationToken: "proof" }))
        );
        renderApp(<Login />);
        const create = () => screen.getByRole<HTMLButtonElement>("button", { name: "Create Account" });

        await verifyEmail();
        expect(create().disabled).toBe(false);
        await type("Email", "x");
        expect(create().disabled).toBe(true);
        expect(screen.getByRole("button", { name: "Send OTP" })).toBeTruthy();
    });
});
