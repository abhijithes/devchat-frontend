import { unsubscribeFromPush } from "./pushNotifications";
import { getToken, removeToken } from "./token";

const MAX_WAIT_MS = 3000;

/**
 * Ends the session in this browser. Loads the login page from scratch, so
 * nothing the last account had open (cached data, the live connection) stays behind.
 */
export const logout = async (): Promise<void> => {
    const token = getToken();
    removeToken();

    if (token) {
        // This browser stops getting the account's notifications. A slow
        // connection must not keep the user from logging out.
        const timeout = new Promise((resolve) => setTimeout(resolve, MAX_WAIT_MS));
        await Promise.race([unsubscribeFromPush(token), timeout]);
    }

    window.location.assign("/login");
};
