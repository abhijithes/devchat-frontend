import type { QueryClient } from "@tanstack/react-query";
import type { Message, MessageTask, Reaction } from "../../constant/messages";
import type { BaseUserInfo } from "../../constant/types";
import type { MessagePages } from "../../types/chat";

// Loaded messages are in the cache under ["messages", roomId], page by page.
// Page 0 holds the newest ones, and each page runs from old to new.
export const messagesKey = (roomId?: string) => ["messages", roomId];

// Messages on their way are kept apart from the loaded ones, because loading
// those again would drop everything the server doesn't have yet.
export const outboxKey = (roomId?: string) => ["outbox", roomId];

/** Changes the loaded messages of a chat. */
export const changeMessages = (
    queryClient: QueryClient,
    roomId: string,
    change: (messages: Message[]) => Message[],
) =>
    queryClient.setQueryData<MessagePages>(messagesKey(roomId), (old) =>
        old && { ...old, pages: old.pages.map((page) => ({ ...page, messages: change(page.messages) })) },
    );

/** Puts a message from the server into the loaded ones, and takes it out of the outbox if it came from here. */
export const putMessage = (queryClient: QueryClient, message: Message) => {
    queryClient.setQueryData<MessagePages>(messagesKey(message.roomId), (old) => {
        if (!old?.pages.length) return old;
        // It can arrive twice: as the answer to sending it, and live.
        if (old.pages.some((page) => page.messages.some(({ _id }) => _id === message._id))) return old;

        const [newest, ...older] = old.pages;
        return { ...old, pages: [{ ...newest, messages: [...newest.messages, message] }, ...older] };
    });
    queryClient.setQueryData<Message[]>(outboxKey(message.roomId), (old) =>
        old?.filter(({ clientId }) => clientId !== message.clientId),
    );
};

export type EditedText = Pick<Message, "text" | "mentions" | "mentionsEveryone">;

/** Also in the answers that quote it. */
export const withText = (id: string, { text, mentions, mentionsEveryone }: EditedText) => (messages: Message[]) =>
    messages.map((message) => {
        if (message._id === id) return { ...message, text, mentions, mentionsEveryone, isEdited: true };
        return message.replyTo?._id === id ? { ...message, replyTo: { ...message.replyTo, text } } : message;
    });

/** The answers to it stay, without its words. */
export const without = (id: string) => (messages: Message[]) =>
    messages
        .filter((message) => message._id !== id)
        .map((message) => (message.replyTo?._id === id ? { ...message, replyTo: { _id: id, isDeleted: true } } : message));

export const withReactions = (id: string, reactions: Reaction[]) => (messages: Message[]) =>
    messages.map((message) => (message._id === id ? { ...message, reactions } : message));

/** Someone's emoji in place of the one before, or none. */
export const withReaction = (id: string, user: BaseUserInfo, emoji: string | null) => (messages: Message[]) =>
    messages.map((message) => {
        if (message._id !== id) return message;
        const others = (message.reactions ?? []).filter((reaction) => reaction.user?._id !== user._id);
        return { ...message, reactions: emoji ? [...others, { user, emoji }] : others };
    });

/** Null when the task is gone. */
export const withTask = (id: string, task: MessageTask | null) => (messages: Message[]) =>
    messages.map((message) => (message._id === id ? { ...message, task } : message));

export const readBy = (userId: string) => (messages: Message[]) =>
    messages.map((message) =>
        message.readby?.includes(userId) ? message : { ...message, readby: [...(message.readby ?? []), userId] },
    );
