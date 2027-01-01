import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useCall } from "../../contexts/CallContext";
import { useIsBoardShown } from "../board/boardShown";
import NotesQuestion from "../call-notes/NotesQuestion";
import CallScreen from "./CallScreen";
import SmallCall from "./SmallCall";
import { useCallTones } from "./useCallTones";

/** The call, on every page: large at first, and small when the person wants to go on with something else. */
const CallOverlay = () => {
    const { state, isIncoming } = useCall();
    const [isSmall, setIsSmall] = useState(false);
    useCallTones(state === "ringing" && isIncoming, state === "calling");

    // Each call starts large, and how it ended is worth seeing too.
    const isOver = state === "idle" || state === "ringing" || state === "ended";
    useEffect(() => {
        if (isOver) setIsSmall(false);
    }, [isOver]);

    // The bar above a whiteboard has the call then, and it stays small afterwards.
    const isBoardShown = useIsBoardShown();
    useEffect(() => {
        if (isBoardShown && !isOver) setIsSmall(true);
    }, [isBoardShown, isOver]);

    if (state === "idle") return null;
    // The question comes wherever the person is, because the others wait for the answer.
    if (isBoardShown && !isOver) return <NotesQuestion />;

    return (
        <>
            {createPortal(
                isSmall && !isOver ? <SmallCall onOpen={() => setIsSmall(false)} /> : <CallScreen onMinimize={() => setIsSmall(true)} />,
                document.body,
            )}
            <NotesQuestion />
        </>
    );
};

export default CallOverlay;
