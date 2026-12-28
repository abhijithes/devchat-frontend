import { isAxiosError } from "axios";

/** What the server says went wrong, or else `fallback`. */
export const errorMessage = (error: unknown, fallback: string): string => {
    const message: unknown = isAxiosError(error) ? error.response?.data?.message : undefined;
    return typeof message === "string" && message ? message : fallback;
};
