import { expect, it } from "vitest";
import { signIn, stubLocation } from "../test/helpers";
import { logout } from "./logout";
import { getToken, getUserPublicInfo } from "./token";

it("logging out forgets the account and opens the login page", async () => {
    signIn();
    const location = stubLocation("/settings");
    await logout();
    expect([getToken(), getUserPublicInfo()]).toEqual([null, null]);
    expect(location.assign).toHaveBeenCalledWith("/login");
});
