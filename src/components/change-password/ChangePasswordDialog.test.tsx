import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";

vi.mock("@react-oauth/google", () => ({
    GoogleLogin: ({ onSuccess }: { onSuccess: (answer: { credential: string }) => void }) => (
        <button type="button" onClick={() => onSuccess({ credential: "from-google" })}>
            Continue with Google
        </button>
    ),
}));
vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "a-client");
const { default: ChangePasswordDialog } = await import("./ChangePasswordDialog");

it("lets someone who signs in with Google set a password without having one", async () => {
    signIn();
    let sent: unknown;
    server.use(
        http.patch(`${API}/users/${me.id}/password`, async ({ request }) => {
            sent = await request.json();
            return HttpResponse.json({ token: "new-token", publicData: me });
        })
    );
    const onClose = vi.fn();
    renderApp(<ChangePasswordDialog usesGoogle onClose={onClose} />);
    const google = () => screen.queryByRole("button", { name: "Continue with Google" });

    await userEvent.type(screen.getByLabelText(/^New password/), "long enough");
    expect(google()).toBeNull();
    await userEvent.type(screen.getByLabelText("Repeat new password"), "long enough");
    await userEvent.click(google()!);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent).toEqual({ credential: "from-google", newPassword: "long enough" });
    expect(localStorage.getItem("token")).toBe("new-token");
});

it("doesn't offer Google to someone who isn't linked to it", () => {
    renderApp(<ChangePasswordDialog usesGoogle={false} onClose={() => {}} />);
    expect(screen.queryByText(/sign in with Google/)).toBeNull();
});
