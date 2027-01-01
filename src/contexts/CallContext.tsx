import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import type { BaseUserInfo } from "../constant/types";
import type { GroupCall, NotesState } from "../types/call";
import type { ChatsListType } from "../types/chat";
import type { CallKind, CallSignal, CallView, SavedCall } from "./call/types";
import { useCallNotes } from "./call/useCallNotes";
import { useGroupCall } from "./call/useGroupCall";
import { useOpenedCall } from "./call/useOpenedCall";
import { usePrivateCall } from "./call/usePrivateCall";
import { useRunningCall } from "./call/useRunningCall";
import { useWakeLock } from "./call/useWakeLock";
import { useUsersInChat } from "./chatListContext";
import { useSocket } from "./SocketBaseContext";

interface CallContextType extends CallView {
    startCall: (user: BaseUserInfo, roomId: string, kind?: CallKind) => Promise<void>;
    /** Starts the call of this group, or joins the one that runs. */
    joinGroupCall: (chat: Pick<ChatsListType, "roomId" | "name">) => Promise<void>;
    acceptCall: () => void;
    rejectCall: () => void;
    /** Hangs up, or closes the screen of a call that ended. */
    endCall: () => void;
    toggleMute: () => void;
    /** For when the browser waits for a press before it plays anything. */
    playSound: () => void;
    /** Whether notes are taken of this call. Null until someone asks for them. */
    notes: NotesState | null;
    askForNotes: () => void;
    answerNotes: (agrees: boolean) => void;
    stopNotes: () => void;
    /** The calls that run now in the groups of this person. */
    groupCalls: GroupCall[];
    /** The last call between two people, once it is saved, so that an open chat can show it. */
    latestCallLog: SavedCall | null;
}

const CallContext = createContext<CallContextType | undefined>(undefined);

/** A call can ring before the chat list has loaded, so names are filled in once it is there. */
const withNames = (view: CallView, chats: ChatsListType[]): CallView => {
    const chat = chats.find(({ roomId }) => roomId === view.roomId);
    if (!chat) return view;
    const { peer, group } = view;
    const person = peer && !peer.firstName && [...chat.allMembers, chat.user].find(({ _id }) => _id === peer._id);
    return { ...view, peer: person || peer, group: group && (chat.name || group) };
};

const CallProvider = ({ children }: { children: ReactNode }) => {
    const { socket } = useSocket();
    const { usersInChat } = useUsersInChat();

    // Handlers of the socket look people up here.
    const chats = useRef(usersInChat);
    useEffect(() => {
        chats.current = usersInChat;
    }, [usersInChat]);

    const { view, running, toggleMute, playSound } = useRunningCall();
    const { start: startCall, accept, hangUp, latestCallLog } = usePrivateCall(running, socket, chats);
    const { groupCalls, join: joinGroupCall, enter, hangUp: hangUpGroup } = useGroupCall(running, socket, chats);
    const callNotes = useCallNotes(running, socket, view.state, chats);
    useWakeLock(view.state === "connecting" || view.state === "active");

    const acceptCall = useCallback(() => {
        const call = running.current();
        if (call && running.state() === "ringing") (call.group ? enter : accept)(call);
    }, [running, enter, accept]);

    useOpenedCall(running, socket, view.state, groupCalls, { accept: acceptCall, join: joinGroupCall });

    const endCall = useCallback(() => {
        const call = running.current();
        if (!call) running.dismiss();
        else (call.group ? hangUpGroup : hangUp)(call);
    }, [running, hangUp, hangUpGroup]);

    // What both kinds of calls have in common
    useEffect(() => {
        const isMine = ({ callId }: CallSignal) => !!callId && running.current()?.id === callId;

        // Answered or declined in another tab
        const onHandled = (signal: CallSignal) => {
            if (isMine(signal) && running.state() === "ringing") running.dismiss();
        };
        const onMoved = (signal: CallSignal) => {
            if (isMine(signal)) running.finish("This call goes on in your other tab.");
        };

        // The server gives a call up when its tab doesn't come back after a lost connection.
        const onConnect = () => {
            const call = running.current();
            if (call?.isPlaced) socket.emit("call:attach", { callId: call.id });
        };

        socket.on("call:handled", onHandled);
        socket.on("call:moved", onMoved);
        socket.on("connect", onConnect);
        return () => {
            socket.off("call:handled", onHandled);
            socket.off("call:moved", onMoved);
            socket.off("connect", onConnect);
        };
    }, [socket, running]);

    const value = useMemo<CallContextType>(
        () => ({
            ...withNames(view, usersInChat),
            startCall,
            joinGroupCall,
            acceptCall,
            rejectCall: endCall,
            endCall,
            toggleMute,
            playSound,
            ...callNotes,
            groupCalls,
            latestCallLog,
        }),
        [view, usersInChat, startCall, joinGroupCall, acceptCall, endCall, toggleMute, playSound, callNotes, groupCalls, latestCallLog],
    );

    return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
};

const useCall = () => {
    const ctx = useContext(CallContext);
    if (!ctx) throw new Error("useCall must be used within CallProvider");
    return ctx;
};

export { CallProvider, useCall };
