import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, WifiOff } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { BaseUserInfo } from "../../constant/types";
import { openLatestBoard } from "../../services/board-service";
import type { PersonOnBoard } from "../../types/board";
import type { ChatsListType } from "../../types/chat";
import { chatPeople } from "../../utils/chatPeople";
import { errorMessage } from "../../utils/error-message";
import { listNames } from "../../utils/listNames";
import { getMyId } from "../../utils/token";
import { LATEST_BOARD } from "../chat-window/useChatPanels";
import ErrorBoundary from "../error-boundary/ErrorBoundary";
import Spinner from "../loaders/Spinner";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import BoardCall from "./BoardCall";
import type { BoardHandle } from "./BoardCanvas";
import BoardMenu from "./BoardMenu";
import BoardPeople from "./BoardPeople";
import { setBoardShown } from "./boardShown";
import type { BoardState } from "./BoardSync";
import { boardsKey } from "./useBoards";
import { useNewMessages } from "./useNewMessages";

declare global {
    interface Window {
        EXCALIDRAW_ASSET_PATH?: string | string[];
        EXCALIDRAW_THROTTLE_RENDER?: boolean;
    }
}

// Where Excalidraw finds its fonts: public/board/fonts. It reads this when it loads. The large one for Chinese
// isn't there and comes from Excalidraw's own address, for the few who need it.
window.EXCALIDRAW_ASSET_PATH = "/board/";
// Draws once per picture of the screen, also when several changes arrive in between.
window.EXCALIDRAW_THROTTLE_RENDER = true;

const BoardCanvas = lazy(() => import("./BoardCanvas"));

interface BoardPanelProps {
    chat: ChatsListType;
    /** Or LATEST_BOARD */
    boardId: string;
    onSwitch: (boardId: string) => void;
    onClose: () => void;
    /** Writes in the chat. Missing where nobody would read it. */
    onSend?: (text: string) => void;
}

const Waiting = ({ text }: { text: string }) => (
    <div role="status" className="absolute inset-0 z-10 centered flex-col gap-3 bg-white text-sm text-zinc-500">
        <Spinner />
        {text}
    </div>
);

/** A whiteboard of the chat, in front of everything else. */
const BoardPanel = ({ chat, boardId, onSwitch, onClose, onSend }: BoardPanelProps) => {
    const { showSnackBar } = useSnackBar();
    const queryClient = useQueryClient();
    const handle = useRef<BoardHandle | null>(null);
    const [state, setState] = useState<BoardState>("opening");
    const [people, setPeople] = useState<PersonOnBoard[]>([]);
    /** The board that was there once. After that, a lost connection doesn't hide it any more. */
    const [openedId, setOpenedId] = useState<string | null>(null);
    const newMessages = useNewMessages(chat.roomId);

    const isLatest = boardId === LATEST_BOARD;
    const latest = useQuery({
        queryKey: ["latestBoard", chat.roomId],
        queryFn: () => openLatestBoard(chat.roomId),
        enabled: isLatest,
        // Another one can be the latest by the next time.
        gcTime: 0,
        retry: 1,
    });
    const latestId = isLatest && latest.isSuccess && !latest.isFetching ? latest.data._id : null;
    useEffect(() => {
        if (!latestId) return;
        // It may be a new one, which the list doesn't have yet.
        queryClient.invalidateQueries({ queryKey: boardsKey(chat.roomId) });
        onSwitch(latestId);
    }, [latestId, chat.roomId, queryClient, onSwitch]);

    useEffect(() => {
        setBoardShown(true);
        return () => setBoardShown(false);
    }, []);

    const everyone = useMemo(() => chatPeople(chat), [chat]);
    const nameOf = useCallback((id: string) => everyone.find(({ _id }) => _id === id)?.firstName ?? "Someone", [everyone]);
    const others = everyone.filter(({ _id }) => _id !== getMyId() && people.some(({ id }) => id === _id));

    const handleState = useCallback(
        (next: BoardState) => {
            setState(next);
            if (next === "live") setOpenedId(boardId);
        },
        [boardId],
    );

    const handleClosed = useCallback(
        (reason: "deleted" | "not-found") => {
            queryClient.invalidateQueries({ queryKey: boardsKey(chat.roomId) });
            showSnackBar(reason === "deleted" ? "This board was deleted" : "This board isn't there any more", "info", 4000);
            onClose();
        },
        [chat.roomId, queryClient, showSnackBar, onClose],
    );

    const goTo = (person: BaseUserInfo) => {
        if (!handle.current?.goTo(person._id)) showSnackBar(`${person.firstName} hasn't pointed at anything yet`, "info", 3000);
    };

    const isOpened = openedId === boardId;
    const status =
        isOpened && state !== "live" ? "Reconnecting..." : !isOpened ? "Opening..." : others.length === 0 ? "Only you are here" : `With ${listNames(others.map(({ firstName }) => firstName))}`;

    return createPortal(
        <div role="dialog" aria-modal="true" aria-label="Whiteboard" className="fixed inset-0 z-[900] h-dvh flex flex-col bg-white">
            <header className="relative z-20 shrink-0 h-14 flex items-center gap-1.5 md:gap-2.5 px-1.5 md:px-3 border-b border-zinc-200 bg-white">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label={newMessages > 0 ? `Back to the chat, ${newMessages} new` : "Back to the chat"}
                    title="Back to the chat"
                    className="relative size-10 shrink-0 centered rounded-full text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 transition-colors cursor-pointer"
                >
                    <ArrowLeft size={22} />
                    {newMessages > 0 && (
                        <span
                            aria-hidden="true"
                            className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 centered rounded-full bg-violet-600 text-white text-[11px] font-semibold animate-pop-in"
                        >
                            {newMessages > 9 ? "9+" : newMessages}
                        </span>
                    )}
                </button>
                <BoardMenu key={boardId} chat={chat} boardId={boardId} status={status} onSwitch={onSwitch} onSend={onSend} />
                {isOpened && <BoardPeople people={others} onGoTo={goTo} />}
                <BoardCall chat={chat} />
            </header>

            {isOpened && state === "offline" && (
                <p role="status" className="shrink-0 flex items-center justify-center gap-2 px-3 py-1.5 bg-amber-100 text-amber-900 text-xs md:text-sm">
                    <WifiOff size={15} aria-hidden="true" className="shrink-0" />
                    No connection. Keep drawing, the others get it once you're back.
                </p>
            )}

            <div className="relative flex-1 min-h-0">
                {latest.isError && isLatest ? (
                    <div role="alert" className="absolute inset-0 centered flex-col gap-4 px-6 text-center text-sm text-zinc-600">
                        {errorMessage(latest.error, "The whiteboard couldn't be opened. Please check your connection.")}
                        <button type="button" onClick={() => latest.refetch()} className="input-grad-btn !px-5">
                            Try again
                        </button>
                    </div>
                ) : (
                    <>
                        {!isOpened && <Waiting text="Opening the whiteboard..." />}
                        {!isLatest && (
                            <ErrorBoundary resetKey={boardId}>
                                <Suspense fallback={null}>
                                    <BoardCanvas
                                        key={boardId}
                                        boardId={boardId}
                                        nameOf={nameOf}
                                        handle={handle}
                                        onState={handleState}
                                        onPeople={setPeople}
                                        onClosed={handleClosed}
                                    />
                                </Suspense>
                            </ErrorBoundary>
                        )}
                    </>
                )}
            </div>
        </div>,
        document.body,
    );
};

export default BoardPanel;
