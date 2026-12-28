import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import SnackBarContextProvider from "../components/snack-bar/snack-bar-context";
import { LoaderProvider } from "../contexts/GlobalLoaderContext";

export const me = { id: "u-me", firstName: "Asha", email: "asha@example.com", profilePicture: "" };

/** Puts a session in this browser, as after logging in. Call it before importing a module that reads the token. */
export const signIn = (token = "token-of-asha") => {
    localStorage.setItem("token", token);
    localStorage.setItem("DEV_CHATX_USER_URD", JSON.stringify(me));
};

/** jsdom can't change pages, so this records where the app wanted to go. */
export const stubLocation = (path = "/") => {
    const { origin, href } = new URL(path, "http://localhost:3000");
    const location = { origin, href, pathname: path, assign: vi.fn(), replace: vi.fn() };
    vi.stubGlobal("location", location);
    return location;
};

/** Renders with the providers that nearly every component needs. */
export const renderApp = (ui: ReactNode, path = "/") => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={[path]}>
                <LoaderProvider>
                    <SnackBarContextProvider>{ui}</SnackBarContextProvider>
                </LoaderProvider>
            </MemoryRouter>
        </QueryClientProvider>
    );
};
