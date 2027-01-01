import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSounds } from "../../constant/audio-files";
import type { Message, MessageTask, Reaction } from "../../constant/messages";
import { useCall } from "../../contexts/CallContext";
import { useSocket } from "../../contexts/SocketBaseContext";
import { getCallLogsByRoom } from "../../services/call-service";
import { getMessages, markAsRead } from "../../services/chat-service";
import type { CallLogPage, MessagePage } from "../../types/chat";
import { isLeftToPhone, isLooking, watchLooking } from "../../utils/looking";
import { closeNotifications } from "../../utils/pushNotifications";
import { getUserPublicInfo } from "../../utils/token";
import { isBoardShown, watchBoardShown } from "../board/boardShown";
import { changeMessages, messagesKey, putMessage, readBy, withReactions, withTask, withText, without, type EditedText } from "./messageCache";

/** Pages are loaded newest first and shown oldest first. */
const inOrder = <Page, Item>(pages: Page[] | undefined, itemsOf: (page: Page) => Item[]) =>
    pages?.slice().reverse().flatMap(itemsOf) ?? [];

/** The messages of a chat, loaded page by page, and kept up to date with what the server announces. */
const useMessages = (roomId: string | undefined) => {
    const queryClient = useQueryClient();
    const { socket } = useSocket();
    const [receiveSound] = useState(() => new Audio(MessageSounds.received));

    // Once it was larger, it stays, so that loading everything again brings as much as before.
    const pageSize = useRef<number>(undefined);

    const { data, isLoading, isFetchingNextPage, isFetchNextPageError, fetchNextPage, hasNextPage } = useInfiniteQuery({
        queryKey: messagesKey(roomId),
        queryFn: ({ pageParam }) => getMessages(roomId!, pageParam, pageSize.current),
        initialPageParam: null as string | null,
        getNextPageParam: (page: MessagePage) => (page.hasMore ? page.nextCursor : undefined),
        enabled: !!roomId,
    });

    const loadOlder = useCallback((size?: number) => {
        if (size) pageSize.current = size;
        return fetchNextPage();
    }, [fetchNextPage]);

    const messages = useMemo(() => inOrder(data?.pages, (page) => page.messages), [data]);

    useEffect(() => {
        if (!roomId) return;

        // It stays while the chat is open in an app that nobody looks at.
        const closeNotification = () => {
            if (!isLooking()) return;
            closeNotifications(roomId).catch((err) => console.error("Could not close the notification:", err));
        };
        const markRead = () => {
            // Nobody sees the messages behind a whiteboard. They count as read once it is closed.
            if (isBoardShown()) return;
            closeNotification();
            markAsRead(roomId)
                .then((hadMentions) => {
                    if (!hadMentions) return;
                    queryClient.invalidateQueries({ queryKey: ["notifications"] });
                    queryClient.invalidateQueries({ queryKey: ["chatList"] });
                })
                .catch((err) => console.error("Could not mark the messages as read:", err));
        };
        markRead();

        // A new message, also one of your own from another tab or device
        const onMessage = (message: Message) => {
            putMessage(queryClient, message);
            if (message.senderId?._id === getUserPublicInfo()?.id) return;
            if (!isLeftToPhone()) receiveSound.play().catch((err) => console.error(err));
            markRead();
        };
        const onUpdated = ({ id, roomId, ...edited }: EditedText & { id: string; roomId: string }) =>
            changeMessages(queryClient, roomId, withText(id, edited));
        const onDeleted = ({ _id, roomId }: { _id: string; roomId: string }) =>
            changeMessages(queryClient, roomId, without(_id));
        const onRead = ({ userId, roomId }: { userId: string; roomId: string }) =>
            changeMessages(queryClient, roomId, readBy(userId));

        const onTask = ({ id, roomId, task }: { id: string; roomId: string; task: MessageTask | null }) =>
            changeMessages(queryClient, roomId, withTask(id, task));

        const onReactions = ({ id, roomId, reactions }: { id: string; roomId: string; reactions: Reaction[] }) =>
            changeMessages(queryClient, roomId, withReactions(id, reactions));

        const stopWatching = watchLooking(closeNotification);
        const stopWatchingBoard = watchBoardShown(markRead);
        socket.on("connect", markRead);
        socket.on("receive_message", onMessage);
        socket.on("message_updated", onUpdated);
        socket.on("message_deleted", onDeleted);
        socket.on("messages_read", onRead);
        socket.on("message_task", onTask);
        socket.on("message_reactions", onReactions);
        return () => {
            stopWatching();
            stopWatchingBoard();
            socket.off("connect", markRead);
            socket.off("receive_message", onMessage);
            socket.off("message_updated", onUpdated);
            socket.off("message_deleted", onDeleted);
            socket.off("messages_read", onRead);
            socket.off("message_task", onTask);
            socket.off("message_reactions", onReactions);
        };
    }, [socket, roomId, queryClient, receiveSound]);

    return {
        messages,
        isLoading,
        isFetchingOlder: isFetchingNextPage,
        hasOlderFailed: isFetchNextPageError,
        loadOlder,
        hasOlder: hasNextPage,
    };
};

/** The calls of a chat, as far back as `since`. */
const useCallHistory = (roomId: string | undefined, since: number) => {
    const queryClient = useQueryClient();
    const { socket } = useSocket();
    const { latestCallLog } = useCall();

    const { data, error, hasNextPage, isFetching, fetchNextPage } = useInfiniteQuery({
        queryKey: ["callLogs", roomId],
        queryFn: ({ pageParam }) => getCallLogsByRoom(roomId!, pageParam),
        initialPageParam: null as string | null,
        // The server before December 2026 sends a cursor without "_", which leads to the same calls again.
        getNextPageParam: (page: CallLogPage) =>
            page.hasMore && page.nextCursor?.includes("_") ? page.nextCursor : undefined,
        enabled: !!roomId,
    });

    useEffect(() => {
        if (error) console.error("[CallLogs] Error:", error);
    }, [error]);

    // A call in this chat just ended
    useEffect(() => {
        if (roomId && latestCallLog?.roomId === roomId) {
            queryClient.invalidateQueries({ queryKey: ["callLogs", roomId] });
        }
    }, [latestCallLog, roomId, queryClient]);

    // The notes of a call were written, changed or deleted
    useEffect(() => {
        const reload = ({ roomId }: { roomId: string }) => queryClient.invalidateQueries({ queryKey: ["callLogs", roomId] });
        // Notes may have been finished while the connection was lost.
        const onConnect = () => roomId && reload({ roomId });
        socket.on("call_notes", reload);
        socket.on("connect", onConnect);
        return () => {
            socket.off("call_notes", reload);
            socket.off("connect", onConnect);
        };
    }, [socket, roomId, queryClient]);

    const all = useMemo(() => inOrder(data?.pages, (page) => page.callLogs), [data]);
    const calls = useMemo(() => all.filter((call) => new Date(call.endedAt).getTime() >= since), [all, since]);

    useEffect(() => {
        if (hasNextPage && !isFetching && calls.length === all.length) fetchNextPage();
    }, [hasNextPage, isFetching, calls, all, fetchNextPage]);

    return calls;
};

/** Everything the open chat shows, apart from the messages on their way: see useSendMessage. */
export const useChatMessages = (roomId: string | undefined) => {
    const chat = useMessages(roomId);

    // Calls are loaded as far back as the messages are, and shown no further back than that.
    const { messages, hasOlder } = chat;
    const calls = useCallHistory(roomId, hasOlder && messages.length > 0 ? new Date(messages[0].createdAt).getTime() : 0);

    return { ...chat, calls };
};
