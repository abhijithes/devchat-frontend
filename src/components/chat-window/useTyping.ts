import { useEffect, useRef, useState } from "react";
import { useSocket } from "../../contexts/SocketBaseContext";
import { getUserPublicInfo } from "../../utils/token";

export interface TypingUser {
    id: string;
    firstName: string;
    profilePicture?: string;
}

const STOP_AFTER_MS = 1000;

/** Who else is writing in this chat. */
export const useTypingUsers = (roomId: string | undefined) => {
    const { socket } = useSocket();
    const [typing, setTyping] = useState<TypingUser[]>([]);

    useEffect(() => {
        if (!roomId) return;

        const onTyping = ({ user }: { user: TypingUser }) =>
            setTyping((prev) => (prev.some((other) => other.id === user.id) ? prev : [...prev, user]));
        const onStopTyping = ({ user }: { user: string }) =>
            setTyping((prev) => prev.filter((other) => other.id !== user));

        socket.on("typing", onTyping);
        socket.on("stop_typing", onStopTyping);
        return () => {
            socket.off("typing", onTyping);
            socket.off("stop_typing", onStopTyping);
            setTyping([]);
        };
    }, [socket, roomId]);

    return typing;
};

/** Tells the others that you are writing. Call it with every key; it says so once, and takes it back after a second. */
export const useTellTyping = (roomId: string | undefined) => {
    const { socket } = useSocket();
    const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
    const isTyping = useRef(false);

    return () => {
        const user = getUserPublicInfo();
        if (!isTyping.current) {
            isTyping.current = true;
            socket.emit("typing", { roomId, userId: user });
        }

        clearTimeout(timeout.current);
        timeout.current = setTimeout(() => {
            isTyping.current = false;
            socket.emit("stop_typing", { roomId, userId: user?.id });
        }, STOP_AFTER_MS);
    };
};
