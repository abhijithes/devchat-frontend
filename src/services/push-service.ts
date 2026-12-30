import { isAxiosError } from "axios";
import { endpoints } from "../constant/constant";
import api from "../utils/axios";

/** The public key that notifications from this server need, or null when it sends none. */
export const getPushKey = async (): Promise<string | null> => {
    const fromBuild: string | null = import.meta.env.VITE_VAPID_PUBLIC_KEY || null;
    try {
        const { data } = await api.get<{ key: string | null }>(endpoints.pushKey);
        return data.key ?? null;
    } catch (err) {
        // A server from before January 2027 doesn't tell it.
        if (isAxiosError(err) && err.response?.status === 404) return fromBuild;
        throw err;
    }
};
