import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { signIn, stubLocation } from "../test/helpers";
import { API, server } from "../test/server";
import api from "./axios";

describe("the shared request helper", () => {
    it("sends the token that is saved at that moment", async () => {
        const seen: (string | null)[] = [];
        server.use(
            http.get(`${API}/ping`, ({ request }) => {
                seen.push(request.headers.get("Authorization"));
                return HttpResponse.json({});
            })
        );
        await api.get(`${API}/ping`);
        signIn("first");
        await api.get(`${API}/ping`);
        signIn("second");
        await api.get(`${API}/ping`);
        expect(seen).toEqual([null, "Bearer first", "Bearer second"]);
    });

    it.each([
        ["opens the login page when the session has ended", "/chat", ["http://localhost:3000/login"]],
        ["stays where it is on the login page", "/login", undefined],
        ["stays where it is on the start page", "/", undefined],
    ])("%s", async (_name, path, expected) => {
        const location = stubLocation(path);
        server.use(
            http.get(`${API}/ping`, () =>
                HttpResponse.json({ code: "TOKEN_EXPIRED", redirectTo: "/login" }, { status: 401 })
            )
        );
        await expect(api.get(`${API}/ping`)).rejects.toMatchObject({ response: { status: 401 } });
        expect(location.replace.mock.lastCall).toEqual(expected);
    });
});
