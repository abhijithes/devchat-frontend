import { endpoints } from "../constant/constant";
import type { Message } from "../constant/messages";
import type { BaseUserInfo } from "../constant/types";
import type { MessagePage, SearchPage, ServerChat } from "../types/chat";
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

export const renameGroup = async (roomId: string, name: string): Promise<void> => {
    await api.patch(endpoints.renameGroup(roomId), { name });
};

export const addGroupMembers = async (roomId: string, memberList: string[]): Promise<void> => {
    await api.patch(endpoints.addGroupMembers(roomId), { memberList });
};

export const removeGroupMember = async (roomId: string, memberId: string): Promise<void> => {
    await api.delete(endpoints.removeGroupMember(roomId), { data: { memberId } });
};

export const makeGroupAdmin = async (roomId: string, memberId: string): Promise<void> => {
    await api.patch(endpoints.makeGroupAdmin(roomId), { memberId });
};

export const removeGroupAdmin = async (roomId: string, memberId: string): Promise<void> => {
    await api.patch(endpoints.removeGroupAdmin(roomId), { memberId });
};

export const leaveGroup = async (roomId: string): Promise<void> => {
    await api.post(endpoints.leaveGroup(roomId));
};

type NewMessage = Pick<Message, "clientId" | "roomId" | "text" | "files" | "messageType"> & {
    /** The id of the message it answers. */
    replyTo?: string;
};

/** Answers the saved message. The server before December 2026 doesn't send it back. */
export const sendMessage = async (message: NewMessage): Promise<Message | undefined> => {
    const { data } = await api.post<{ data?: Message }>(endpoints.sendMessage, message);
    return data.data;
};

/** Sends a message on to other chats. Answers the new messages, one for each chat. */
export const forwardMessage = async (messageId: string, roomIds: string[]): Promise<Message[]> => {
    const { data } = await api.post<{ data: Message[] }>(endpoints.forwardMessage, { messageId, roomIds });
    return data.data;
};

export const updateMessage = async ({ id, text }: { id: string; text: string }): Promise<void> => {
    await api.patch(endpoints.updateMessage(id), { text });
};

export const deleteMessage = async (id: string): Promise<void> => {
    await api.delete(endpoints.deleteMessage(id));
};

/** Puts your emoji on a message in place of the one before. Null takes it off. */
export const setReaction = async ({ id, emoji }: { id: string; emoji: string | null }): Promise<void> => {
    await api.put(endpoints.setReaction(id), { emoji });
};

/** Answers whether there were mentions of you among them. */
export const markAsRead = async (roomId: string): Promise<boolean> => {
    const { data } = await api.patch<{ mentionsRead?: boolean }>(endpoints.markAsRead, { roomId });
    return !!data.mentionsRead;
};

/** Looks through your chats, or one of them, from the newest message to the oldest. */
export const searchMessages = async (q: string, roomId: string | undefined, cursor: string | null): Promise<SearchPage> => {
    const params = { q, roomId, cursor: cursor ?? undefined };
    const { data } = await api.get<SearchPage>(endpoints.searchMessages, { params });
    return data;
};

export const getMessages = async (roomId: string, cursor: string | null, limit?: number): Promise<MessagePage> => {
    const { data } = await api.get<MessagePage>(endpoints.getChats(roomId, cursor, limit));
    return data;
};
