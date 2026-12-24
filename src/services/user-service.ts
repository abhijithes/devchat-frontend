import { endpoints } from "../constant/constant";
import type { BaseUserInfo } from "../constant/types";
import type { Profile, ProfileChanges, PublicProfile } from "../types/user";
import api from "../utils/axios";

/** People whose name or email holds the text, without the person with `exceptId`. */
export const searchUsers = async (exceptId: string, search: string): Promise<BaseUserInfo[]> => {
    const { data } = await api.get<BaseUserInfo[]>(
        `${endpoints.searchUser}/${exceptId}?search=${encodeURIComponent(search)}`,
    );
    return data;
};

export const getProfile = async (id: string): Promise<Profile> => {
    const { data } = await api.get<Profile>(endpoints.getUserWithProjects(id));
    return data;
};

export const getPublicProfile = async (id: string): Promise<PublicProfile> => {
    const { data } = await api.get<PublicProfile>(endpoints.fetchPublicProfile(id));
    return data;
};

/** The answer holds the saved fields, without project lists, and the pins only as ids. */
export const updateProfile = async (id: string, changes: ProfileChanges): Promise<Profile> => {
    const { data } = await api.patch<Profile>(endpoints.updateUser(id), changes);
    return data;
};

export const savePins = async (id: string, projects: { project: string; role: string }[]): Promise<void> => {
    await api.put(endpoints.updatePinnedProj(id), { projects });
};
