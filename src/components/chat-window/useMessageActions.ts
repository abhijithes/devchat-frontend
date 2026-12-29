import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Message } from "../../constant/messages";
import { useSocket } from "../../contexts/SocketBaseContext";
import { deleteMessage, setReaction, updateMessage } from "../../services/chat-service";
import type { MessagePages } from "../../types/chat";
import { getUserPublicInfo } from "../../utils/token";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import { changeMessages, messagesKey, withReaction, withText, without, type EditedText } from "./messageCache";

/** Shows a change to a saved message at once, and takes it back when the server refuses it. */
const useMessageChange = <Change extends { roomId: string }>(
    save: (change: Change) => Promise<void>,
    apply: (change: Change) => (messages: Message[]) => Message[],
    failed: string,
    onSuccess?: (change: Change) => void,
) => {
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();

    return useMutation({
        mutationFn: save,
        onMutate: async (change: Change) => {
            await queryClient.cancelQueries({ queryKey: messagesKey(change.roomId) });
            const before = queryClient.getQueryData<MessagePages>(messagesKey(change.roomId));
            changeMessages(queryClient, change.roomId, apply(change));
            return before;
        },
        onError: (_error, { roomId }, before) => {
            if (before) queryClient.setQueryData(messagesKey(roomId), before);
            showSnackBar(failed, "error", 3000);
        },
        onSuccess: (_data, change) => onSuccess?.(change),
    });
};

// The new server ignores "edit_message" and "delete_message" and tells the others itself.
// Remove them here once that one is live.

export const useEditMessage = () => {
    const { socket } = useSocket();
    return useMessageChange<EditedText & { id: string; text: string; roomId: string }>(
        updateMessage,
        ({ id, ...edited }) => withText(id, edited),
        "The message couldn't be changed. Please try again.",
        ({ id, text, roomId }) => socket.emit("edit_message", { id, text, roomId }),
    );
};

export const useDeleteMessage = () => {
    const { socket } = useSocket();
    const { showSnackBar } = useSnackBar();
    return useMessageChange<{ id: string; roomId: string }>(
        ({ id }) => deleteMessage(id),
        ({ id }) => without(id),
        "Delete failed!",
        ({ id, roomId }) => {
            socket.emit("delete_message", { _id: id, roomId });
            showSnackBar("Message deleted!", "info", 2000);
        },
    );
};

/** Your emoji on a message. Null takes it off. */
export const useReact = () =>
    useMessageChange<{ id: string; emoji: string | null; roomId: string }>(
        setReaction,
        ({ id, emoji }) => {
            const me = getUserPublicInfo();
            return me ? withReaction(id, { ...me, _id: me.id }, emoji) : (messages) => messages;
        },
        "Your reaction couldn't be saved. Please try again.",
    );
