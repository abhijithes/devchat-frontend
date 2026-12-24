import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { Message } from "../../constant/messages";
import { useSocket } from "../../contexts/SocketBaseContext";
import { sendMessage } from "../../services/chat-service";
import type { MessagePages } from "../../types/chat";
import { errorMessage } from "../../utils/error-message";
import { getUserPublicInfo } from "../../utils/token";

type NewMessage = Pick<Message, "roomId" | "text" | "files" | "messageType">;

// Messages on their way are kept apart from the loaded ones, because loading
// those again would drop everything the server doesn't have yet.
const outboxKey = (roomId?: string) => ["outbox", roomId];

const newClientId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Puts a message from the server into the loaded ones, and takes it out of the outbox if it came from here. */
export const putMessage = (queryClient: QueryClient, message: Message) => {
    queryClient.setQueryData<MessagePages>(["messages", message.roomId], (old) => {
        if (!old?.pages?.length) return old;
        // It can arrive twice: as the answer to sending it, and live.
        if (old.pages.some((page) => page.messages.some(({ _id }) => _id === message._id))) return old;

        const [newest, ...older] = old.pages;
        return { ...old, pages: [{ ...newest, messages: [...newest.messages, message] }, ...older] };
    });
    queryClient.setQueryData<Message[]>(outboxKey(message.roomId), (old) =>
        old?.filter(({ clientId }) => clientId !== message.clientId)
    );
};

/** Sends messages to a chat. `outbox` holds the ones that are on their way or failed. */
export const useSendMessage = (roomId: string | undefined, onSent: () => void) => {
    const queryClient = useQueryClient();
    const { socket } = useSocket();

    const { data: outbox } = useQuery<Message[]>({
        queryKey: outboxKey(roomId),
        queryFn: () => [],
        initialData: [],
        staleTime: Infinity,
        gcTime: Infinity,
    });

    const change = (message: Message, update: (outbox: Message[]) => Message[]) =>
        queryClient.setQueryData<Message[]>(outboxKey(message.roomId), (old) => update(old ?? []));

    const discard = (message: Message) => change(message, (old) => old.filter(({ _id }) => _id !== message._id));

    const deliver = async (message: Message) => {
        const { clientId, text, files, messageType } = message;
        try {
            const saved = await sendMessage({ clientId, roomId: message.roomId, text, files, messageType });
            if (saved) {
                putMessage(queryClient, saved);
            } else {
                // The server before December 2026 doesn't return the message, and leaves it to
                // the app to tell the others. Remove this once the new one is live.
                socket.emit("send_message", { ...message, state: undefined });
                await queryClient.invalidateQueries({ queryKey: ["messages", message.roomId] });
            }
            discard(message);
            onSent();
        } catch (error) {
            const reason = errorMessage(error, "This message wasn't sent.");
            change(message, (old) =>
                old.map((item) => (item._id === message._id ? { ...item, state: "failed", failure: reason } : item))
            );
        }
    };

    const send = (newMessage: NewMessage) => {
        const user = getUserPublicInfo();
        const clientId = newClientId();
        const message: Message = {
            ...newMessage,
            _id: clientId,
            clientId,
            state: "sending",
            senderId: { ...user, _id: user.id },
            readby: [],
            createdAt: new Date().toISOString(),
        };
        change(message, (old) => [...old, message]);
        deliver(message);
    };

    const retry = (message: Message) => {
        change(message, (old) =>
            old.map((item) => (item._id === message._id ? { ...item, state: "sending", failure: undefined } : item))
        );
        deliver(message);
    };

    return { outbox, send, retry, discard };
};
