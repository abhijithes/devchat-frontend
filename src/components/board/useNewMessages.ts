import { useEffect, useState } from "react";
import type { Message } from "../../constant/messages";
import { useSocket } from "../../contexts/SocketBaseContext";
import { getMyId } from "../../utils/token";

/** How many messages of others came into this chat since the board covers it. */
export const useNewMessages = (roomId: string) => {
    const { socket } = useSocket();
    const [count, setCount] = useState(0);

    useEffect(() => {
        const onMessage = (message: Message) => {
            if (message.roomId === roomId && message.senderId?._id !== getMyId()) setCount((before) => before + 1);
        };
        socket.on("receive_message", onMessage);
        return () => {
            socket.off("receive_message", onMessage);
        };
    }, [socket, roomId]);

    return count;
};
