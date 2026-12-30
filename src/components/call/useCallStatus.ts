import { useEffect, useState } from "react";
import { useCall } from "../../contexts/CallContext";
import { fullName } from "../../utils/fullName";

const twoDigits = (value: number) => value.toString().padStart(2, "0");

/** "02:13", or "1:02:13" */
export const formatDuration = (totalSeconds: number): string => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return `${hours > 0 ? `${hours}:` : ""}${twoDigits(minutes)}:${twoDigits(totalSeconds % 60)}`;
};

const secondsSince = (date: Date | null) => (date ? Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000)) : 0);

/** The name and the line below it, the same on the large and the small call screen. */
export const useCallStatus = () => {
    const { state, group, peer, isReconnecting, connectedAt, people, message } = useCall();
    const [, tick] = useState(0);

    useEffect(() => {
        if (state !== "active") return;
        const interval = setInterval(() => tick((count) => count + 1), 1000);
        return () => clearInterval(interval);
    }, [state]);

    const person = peer?.firstName ? fullName({ email: "", ...peer, firstName: peer.firstName }) : null;
    const title = group ?? person ?? "Unknown caller";

    const status = (() => {
        switch (state) {
            case "calling":
                return "Calling...";
            case "ringing":
                return group ? `${person ?? "Someone"} started a group call` : "Incoming call";
            case "connecting":
                return group ? "Joining..." : "Connecting...";
            case "active":
                if (isReconnecting) return "Reconnecting...";
                if (group && people.length === 0) return "Waiting for others to join";
                return `Connected ${formatDuration(secondsSince(connectedAt))}`;
            case "ended":
                return message ?? "Call ended";
            default:
                return "";
        }
    })();

    return { title, status, isGood: state === "active" && !isReconnecting };
};
