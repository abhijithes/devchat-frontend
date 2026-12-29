import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Message } from "../../constant/messages";
import type { ChatsListType } from "../../types/chat";
import { callsMe } from "../../utils/mentions";
import { getMyId } from "../../utils/token";
import { distanceToBottom, isInView, NEAR_BOTTOM_PX } from "./scrolling";

/**
 * The message that mentions you and that you haven't seen yet, for the button that leads
 * to it. Call `look` when the list was scrolled: once it is in view, it counts as seen.
 */
export const useUnreadMention = (
    chat: ChatsListType | null,
    messages: Message[],
    listRef: RefObject<HTMLDivElement | null>,
) => {
    const [mentionId, setMentionId] = useState<string | null>(null);
    const newestId = useRef<string>(undefined);
    const chatRef = useRef(chat);
    chatRef.current = chat;

    // Remembered from when the chat was opened. The server takes it as read from then on.
    useEffect(() => {
        setMentionId(chatRef.current?.unreadMention ?? null);
        newestId.current = undefined;
    }, [chat?.roomId]);

    // One that arrives while you are reading further up
    useEffect(() => {
        const newest = messages.at(-1);
        const isNew = newestId.current !== undefined && newest?._id !== newestId.current;
        newestId.current = newest?._id;
        const list = listRef.current;
        if (!newest || !isNew || !list || distanceToBottom(list) < NEAR_BOTTOM_PX) return;
        if (callsMe(newest, getMyId())) setMentionId((old) => old ?? newest._id);
    }, [messages, listRef]);

    const look = useCallback(() => {
        const list = listRef.current;
        if (mentionId && list && isInView(mentionId, list)) setMentionId(null);
    }, [mentionId, listRef]);
    useEffect(look, [look, messages]);

    return { mentionId, look, clear: () => setMentionId(null) };
};
