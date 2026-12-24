import { endpoints } from "../constant/constant";
import type { CallRecord, Message } from "../constant/messages";
import type { BaseUserInfo } from "../constant/types";
import type { CallLogPage, MessagePage, ServerChat } from "../types/chat";
import api from "../utils/axios";
import { getUserPublicInfo } from "../utils/token";
import { searchUsers } from "./user-service";

/** Everyone you could chat with whose name or email holds the text. */
export const getUserslist = (searchTerm: string): Promise<BaseUserInfo[]> =>
    searchUsers(getUserPublicInfo()?.id ?? "", searchTerm);

/** Starts a chat, or finds the one that is already there. Answers its id. */
export const openChats = async (recieverIds: string[], groupName?: string): Promise<string> => {
    const { data } = await api.post<{ chatId: string }>(endpoints.createChat, { recieverIds, name: groupName });
    return data.chatId;
};

export const getChatsList = async (): Promise<ServerChat[]> => {
    const { data } = await api.get<{ chats?: ServerChat[] }>(endpoints.getChatsList);
    return data.chats ?? [];
};

type NewMessage = Pick<Message, "clientId" | "roomId" | "text" | "files" | "messageType">;

/** Answers the saved message. The server before December 2026 doesn't send it back. */
export const sendMessage = async (message: NewMessage): Promise<Message | undefined> => {
    const { data } = await api.post<{ data?: Message }>(endpoints.sendMessage, message);
    return data.data;
};

export const updateMessage = async ({ id, text }: { id: string; text: string }): Promise<void> => {
    await api.patch(endpoints.updateMessage(id), { text });
};

export const deleteMessage = async (id: string): Promise<void> => {
    await api.delete(endpoints.deleteMessage(id));
};

export const markAsRead = async (roomId: string): Promise<void> => {
    await api.patch(endpoints.markAsRead, { roomId });
};

export const getMessages = async (roomId: string, cursor: string | null): Promise<MessagePage> => {
    const { data } = await api.get<MessagePage>(endpoints.getChats(roomId, cursor));
    return data;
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
