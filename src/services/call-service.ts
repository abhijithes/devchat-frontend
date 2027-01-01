import { isAxiosError } from "axios";
import { endpoints } from "../constant/constant";
import type { CallRecord } from "../constant/messages";
import type { GroupCall, SoundAccess } from "../types/call";
import type { CallLogPage } from "../types/chat";
import api from "../utils/axios";

// The same list as on the server, for when that one can't be reached
const FALLBACK_ICE_SERVERS: RTCIceServer[] = [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
];

/** The servers that help two browsers find each other. */
export const getIceServers = async (): Promise<RTCIceServer[]> => {
    try {
        const { data } = await api.get<{ iceServers?: RTCIceServer[] }>(endpoints.getIceServers);
        if (data.iceServers?.length) return data.iceServers;
    } catch (err) {
        console.warn("Could not load ICE servers, falling back to STUN", err);
    }
    return FALLBACK_ICE_SERVERS;
};

/** The server before January 2027 knows only calls between two people, directly between their browsers. */
const isMissing = (err: unknown) => isAxiosError(err) && err.response?.status === 404;

/** How to join the sound of a call that was accepted, or null when it goes directly. */
export const getCallSound = async (callId: string): Promise<SoundAccess | null> => {
    try {
        const { data } = await api.post<{ access: SoundAccess | null }>(endpoints.getCallSound(callId));
        return data.access;
    } catch (err) {
        if (isMissing(err)) return null;
        throw err;
    }
};

/** The calls that run now in the groups of this person. */
export const getGroupCalls = async (): Promise<GroupCall[]> => {
    try {
        const { data } = await api.get<{ calls: GroupCall[] }>(endpoints.getGroupCalls);
        return data.calls;
    } catch (err) {
        if (isMissing(err)) return [];
        throw err;
    }
};

/** Starts the call of a group, or joins the one that runs. */
export const joinGroupCall = async (roomId: string): Promise<{ call: GroupCall; access: SoundAccess }> => {
    const { data } = await api.post<{ call: GroupCall; access: SoundAccess }>(endpoints.joinGroupCall(roomId));
    return data;
};

type NewCallLog = Omit<CallRecord, "_id" | "callerId" | "peerId" | "createdAt" | "updatedAt" | "notes"> & {
    callerId: string;
    peerId: string;
};

export const createCallLog = async (call: NewCallLog): Promise<Pick<CallRecord, "roomId" | "callId">> => {
    const { data } = await api.post<{ callLog: CallRecord }>(endpoints.createCallLog, call);
    return data.callLog;
};

export const getCallLogsByRoom = async (roomId: string, cursor: string | null): Promise<CallLogPage> => {
    const { data } = await api.get<CallLogPage>(endpoints.getCallLogsByRoom(roomId, cursor));
    return data;
};
