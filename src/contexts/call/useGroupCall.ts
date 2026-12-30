import { useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Socket } from "socket.io-client";
import { getGroupCalls, joinGroupCall } from "../../services/call-service";
import type { GroupCall } from "../../types/call";
import type { ChatsListType } from "../../types/chat";
import { errorMessage } from "../../utils/error-message";
import { getToken, getUserPublicInfo } from "../../utils/token";
import { CallProblem, joinSound } from "./sound";
import type { Call, CallSignal } from "./types";
import type { RunningCall } from "./useRunningCall";

/** After this, the call is still there to join, but it doesn't ring any more. */
const RING_MS = 40_000;

const KEY = ["groupCalls"];
const NO_CALLS: GroupCall[] = [];

interface GroupRing extends CallSignal {
    roomId?: string;
    /** Who started it. */
    from?: string;
}

/** Calls in groups. Anyone in the group can start one, join the one that runs, and leave. The server saves them. */
export const useGroupCall = (running: RunningCall, socket: Socket, chats: { current: ChatsListType[] }) => {
    const queryClient = useQueryClient();
    const { data: groupCalls = NO_CALLS } = useQuery({ queryKey: KEY, queryFn: getGroupCalls, enabled: !!getToken() });

    const leave = useCallback(
        (call: Call) => {
            if (!running.isCurrent(call)) return;
            running.dismiss();
            if (call.id) socket.emit("call:leave", { callId: call.id });
        },
        [running, socket],
    );

    const enter = useCallback(
        async (call: Call) => {
            running.show({ state: "connecting" });
            // Ends it here, and tells the server when it counts this person in already.
            const giveUp = (message: string, wasClosed = false) => {
                if (!running.isCurrent(call)) return;
                running.finish(message, !wasClosed);
                if (call.id) socket.emit("call:leave", { callId: call.id });
            };

            const problem = await running.openMicrophone(call);
            if (problem) return giveUp(problem);
            if (!running.isCurrent(call) || !call.microphone) return;

            try {
                const { call: joined, access } = await joinGroupCall(call.roomId);
                // They left while it was connecting.
                if (!running.isCurrent(call)) return void socket.emit("call:leave", { callId: joined.callId });

                call.id = joined.callId;
                call.isPlaced = true;
                socket.emit("call:attach", { callId: call.id });
                const sound = await joinSound(access, call.microphone, running.soundEvents(call, giveUp));
                if (!running.isCurrent(call)) return sound.close();
                call.sound = sound;
                sound.setMuted(!!call.isMuted);
            } catch (err) {
                console.error("Could not join the call of the group", err);
                giveUp(err instanceof CallProblem ? err.message : errorMessage(err, "Could not join the call. Please try again."));
            }
        },
        [running, socket],
    );

    const join = useCallback(
        async (chat: Pick<ChatsListType, "roomId" | "name">) => {
            if (running.current()) return;
            const { roomId, name } = chat;
            await enter(running.begin({ id: "", roomId, peer: null, group: name || "Group", kind: "audio", isIncoming: false }, "connecting"));
        },
        [running, enter],
    );

    /** Stops the ringing, in the other tabs too. The call goes on without this person. */
    const decline = useCallback(
        (call: Call) => {
            running.dismiss();
            socket.emit("call:quiet", { callId: call.id });
        },
        [running, socket],
    );

    const hangUp = useCallback(
        (call: Call) => (running.state() === "ringing" ? decline(call) : leave(call)),
        [running, decline, leave],
    );

    useEffect(() => {
        const onRing = ({ callId, roomId, from }: GroupRing) => {
            if (!callId || !roomId || !from || running.current()) return;
            const chat = chats.current.find((item) => item.roomId === roomId);
            running.begin(
                {
                    id: callId,
                    roomId,
                    peer: chat?.allMembers.find(({ _id }) => _id === from) ?? { _id: from },
                    group: chat?.name || "Group",
                    kind: "audio",
                    isIncoming: true,
                },
                "ringing",
            );
            running.wait(RING_MS, running.dismiss);
        };

        const onState = ({ roomId, call }: { roomId: string; call: GroupCall | null }) => {
            queryClient.setQueryData<GroupCall[]>(KEY, (old = []) => [
                ...old.filter((item) => item.roomId !== roomId),
                ...(call ? [call] : []),
            ]);
            // A list that is still on its way may be older than this.
            if (queryClient.isFetching({ queryKey: KEY })) queryClient.invalidateQueries({ queryKey: KEY });
            if (call) return;

            // It ended, so it is in the history of the chat now.
            queryClient.invalidateQueries({ queryKey: ["callLogs", roomId] });
            const mine = running.current();
            if (mine?.group && mine.roomId === roomId && running.state() === "ringing") running.dismiss();
        };

        const onEnd = ({ callId }: CallSignal) => {
            const call = running.current();
            if (call?.group && call.id && call.id === callId) running.finish("The call has ended.");
        };

        // What happened without a connection didn't arrive.
        const onConnect = () => queryClient.invalidateQueries({ queryKey: KEY });

        const onPageHide = () => {
            const call = running.current();
            if (call?.group && call.id && running.state() !== "ringing") socket.emit("call:leave", { callId: call.id });
        };

        socket.on("call:group-ring", onRing);
        socket.on("call:group", onState);
        socket.on("call:end", onEnd);
        socket.on("connect", onConnect);
        window.addEventListener("pagehide", onPageHide);
        return () => {
            socket.off("call:group-ring", onRing);
            socket.off("call:group", onState);
            socket.off("call:end", onEnd);
            socket.off("connect", onConnect);
            window.removeEventListener("pagehide", onPageHide);
        };
    }, [socket, chats, running, queryClient]);

    // This person joined in another tab.
    useEffect(() => {
        const call = running.current();
        const myId = getUserPublicInfo()?.id;
        if (!call?.group || running.state() !== "ringing" || !myId) return;
        if (groupCalls.some(({ callId, people }) => callId === call.id && people.includes(myId))) running.dismiss();
    }, [groupCalls, running]);

    return { groupCalls, join, enter, hangUp };
};
