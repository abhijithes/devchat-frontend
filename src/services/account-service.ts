import { endpoints } from "../constant/constant";
import api from "../utils/axios";
import { getMyId } from "../utils/token";
import type { Session } from "./auth-service";

/** `undefined` comes from a server that doesn't know the setting yet. */
interface AccountSettings {
    showActiveStatus?: boolean;
    /** The account is linked to Google, so it may have no password that the person knows. */
    usesGoogle?: boolean;
}

/** What removing the account would do to the person's projects. */
export interface RemovalPlan {
    usesGoogle: boolean;
    handedOver: { name: string; newOwner: string }[];
    deleted: string[];
}

/** Proof that it is really this person: the password, or a fresh answer from Google. */
export type Confirmation = { password: string } | { credential: string };

const myId = (): string => getMyId() ?? "";

export const getAccountSettings = async (): Promise<AccountSettings> => {
    const { data } = await api.get<AccountSettings>(endpoints.getUserById(myId()));
    return { showActiveStatus: data.showActiveStatus, usesGoogle: data.usesGoogle };
};

export const saveActiveStatus = async (showActiveStatus: boolean): Promise<AccountSettings> => {
    const { data } = await api.patch<AccountSettings>(endpoints.updateUser(myId()), { showActiveStatus });
    // An older server ignores what it doesn't know and still answers that all is well.
    if (data.showActiveStatus !== showActiveStatus) throw new Error("The active status was not saved");
    return { showActiveStatus };
};

/** Ends every session of this account, this one too. The answer holds a new one. */
export const changePassword = async (change: Confirmation & { newPassword: string }): Promise<Session> => {
    const { data } = await api.patch<Session>(endpoints.changePassword(myId()), change);
    return data;
};

export const getRemovalPlan = async (): Promise<RemovalPlan> => {
    const { data } = await api.get<RemovalPlan>(endpoints.getRemovalPlan(myId()));
    return data;
};

export const removeAccount = async (confirmation: Confirmation): Promise<void> => {
    await api.delete(endpoints.removeAccount(myId()), { data: confirmation });
};
