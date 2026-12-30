import { useCallback, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { Socket } from "socket.io-client";
import { useSnackBar } from "../../components/snack-bar/snack-bar-context";
import type { GroupCall } from "../../types/call";
import type { CallSignal, CallState } from "./types";
import type { RunningCall } from "./useRunningCall";

interface OpenedCallActions {
    accept: () => void;
    join: (group: { roomId: string }) => void;
}

/**
 * The notification of a call opens a chat with `?call=<id>`, and with `&answer=1` when its Answer
 * button was pressed. This brings the person into that call, or says that it is over. Until then the
 * address keeps it, because the connection and the call come later than the page.
 */
export const useOpenedCall = (
    running: RunningCall,
    socket: Socket,
    state: CallState,
    groupCalls: GroupCall[],
    { accept, join }: OpenedCallActions,
) => {
    const { pathname, search } = useLocation();
    const navigate = useNavigate();
    const { showSnackBar } = useSnackBar();
    const params = new URLSearchParams(search);
    const callId = params.get("call");
    const wantsToAnswer = params.has("answer");

    const forget = useCallback(() => navigate(pathname, { replace: true }), [navigate, pathname]);

    // The server sends the call again when it still rings.
    useEffect(() => {
        const ask = () => socket.emit("call:ready", callId ? { callId } : undefined);
        if (callId && socket.connected) ask();
        socket.on("connect", ask);
        return () => {
            socket.off("connect", ask);
        };
    }, [socket, callId]);

    useEffect(() => {
        if (!callId) return;
        const onOver = (signal: CallSignal) => {
            if (signal.callId !== callId) return;
            forget();
            showSnackBar("That call has already ended.", "info", 4000);
        };
        socket.on("call:over", onOver);
        return () => {
            socket.off("call:over", onOver);
        };
    }, [socket, callId, forget, showSnackBar]);

    useEffect(() => {
        if (!callId) return;
        const call = running.current();
        const group = groupCalls.find((item) => item.callId === callId);
        if (call?.id === callId) {
            forget();
            if (wantsToAnswer && state === "ringing") accept();
        } else if (group) {
            forget();
            if (wantsToAnswer && !call) join(group);
        }
    }, [callId, wantsToAnswer, state, groupCalls, running, forget, accept, join]);
};
