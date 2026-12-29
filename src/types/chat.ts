import type { InfiniteData } from "@tanstack/react-query";
import type { CallRecord, Message } from "../constant/messages";
import type { BaseUserInfo } from "../constant/types";

/** A chat as the app keeps it. */
export interface ChatsListType {
    roomId: string;
    /** The other person. In a group, the first member. */
    user: BaseUserInfo;
    /** In the order they joined. A private chat has only the other person. */
    allMembers: BaseUserInfo[];
    /** Ids of the people who may change the group. */
    admins?: string[];
    unreadCount: number;
    hasUnread: boolean;
    /** The oldest unread message that mentions you. */
    unreadMention?: string | null;
    name?: string;
    type?: "private" | "group";
    lastMessage?: { text?: string; senderId?: string; time?: string; messageId?: string };
    lastMessageTime?: string;
}

/** A chat as the server sends it. */
export interface ServerChat extends Omit<ChatsListType, "roomId" | "user" | "allMembers"> {
    _id: string;
    members?: BaseUserInfo[];
}

/** Pages are loaded newest first. Each one runs from old to new. */
export interface MessagePage {
    messages: Message[];
    nextCursor: string | null;
    hasMore: boolean;
}

export interface CallLogPage {
    callLogs: CallRecord[];
    nextCursor: string | null;
    hasMore: boolean;
}

export type MessagePages = InfiniteData<MessagePage, string | null>;
