import { useCallback, useEffect, useMemo, useState } from "react";
import type { Socket } from "socket.io-client";
import { useSnackBar } from "../../components/snack-bar/snack-bar-context";
import { sendSpeech } from "../../services/call-notes-service";
import type { NotesState } from "../../types/call";
import type { ChatsListType } from "../../types/chat";
import { chatPeople } from "../../utils/chatPeople";
import { getUserPublicInfo } from "../../utils/token";
import { canListen, Listener } from "./listener";
import type { CallState } from "./types";
import type { RunningCall } from "./useRunningCall";

const REFUSED: Record<string, string> = {
    "not-set-up": "Call notes aren't set up yet.",
    "not-in-call": "Notes can be taken once you are connected.",
};

/** Why notes went off, for everyone in the call. */
const describeEnd = ({ reason, by }: NotesState, nameOf: (id?: string) => string, myId?: string) => {
    switch (reason) {
        case "declined":
            return "Notes stay off, because not everyone agreed.";
        case "no-answer":
            return "Notes stay off, because not everyone answered.";
        case "stopped":
            return by === myId ? "You stopped the notes." : `${nameOf(by)} stopped the notes.`;
        case "limit":
            return "The notes stopped, because their credit is used up.";
        default:
            return null;
    }
};

/**
 * Notes of the running call. The server says who still has to agree and when they are on. While they are,
 * this tab sends what this person says, and nothing of the others: their own browsers do that.
 */
export const useCallNotes = (running: RunningCall, socket: Socket, state: CallState, chats: { current: ChatsListType[] }) => {
    const { showSnackBar } = useSnackBar();
    const [saved, setNotes] = useState<NotesState | null>(null);
    const isInCall = state === "connecting" || state === "active";
    const notes = isInCall ? saved : null;

    useEffect(() => {
        if (!isInCall) setNotes(null);
    }, [isInCall]);

    useEffect(() => {
        const onState = (now: NotesState) => {
            const call = running.current();
            // The other tabs of this person hear about it too.
            if (!call?.isPlaced || call.id !== now.callId) return;
            setNotes(now);

            const chat = chats.current.find(({ roomId }) => roomId === call.roomId);
            const nameOf = (id?: string) => (chat && chatPeople(chat).find(({ _id }) => _id === id)?.firstName) || "Someone";
            const message = describeEnd(now, nameOf, getUserPublicInfo()?.id);
            if (message) showSnackBar(message, "info", 4000);
        };
        socket.on("notes:state", onState);
        return () => {
            socket.off("notes:state", onState);
        };
    }, [socket, running, chats, showSnackBar]);

    const listensTo = notes?.state === "on" ? notes.callId : null;
    useEffect(() => {
        const call = running.current();
        if (!listensTo || !call || !canListen()) return;

        const findMicrophone = () => call.sound?.microphone() ?? call.microphone?.getAudioTracks()[0];
        // One after the other, so that a weak connection carries the call first.
        let sending = Promise.resolve();
        const listener = new Listener(findMicrophone, (piece) => {
            sending = sending
                .then(() => sendSpeech(listensTo, piece))
                .catch((err) => console.error("Something you said is missing in the notes:", err));
        });
        listener.start().catch((err) => {
            console.error("Could not listen for the notes:", err);
            showSnackBar("What you say can't be written down in this browser.", "error", 5000);
        });
        return () => listener.stop();
    }, [listensTo, running, showSnackBar]);

    const tell = useCallback(
        (event: string, data?: object, onAnswer?: (answer: { error?: string }) => void) => {
            const callId = running.current()?.id;
            if (!callId) return;
            if (onAnswer) socket.emit(event, { callId, ...data }, onAnswer);
            else socket.emit(event, { callId, ...data });
        },
        [running, socket],
    );

    return useMemo(
        () => ({
            notes,
            /** Asks everyone in the call. Whoever asks has agreed. */
            askForNotes: () =>
                tell("notes:ask", {}, ({ error }) => {
                    if (error) showSnackBar(REFUSED[error] ?? "Notes can't be taken right now.", "error", 4000);
                }),
            answerNotes: (agrees: boolean) => tell("notes:answer", { agrees }),
            /** For everyone. Also takes the question back. */
            stopNotes: () => tell("notes:stop"),
        }),
        [notes, tell, showSnackBar],
    );
};
