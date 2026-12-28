import { endpoints } from "../constant/constant";
import type { CallRecord } from "../constant/messages";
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

type NewCallLog = Omit<CallRecord, "_id" | "callerId" | "peerId" | "createdAt" | "updatedAt"> & {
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
