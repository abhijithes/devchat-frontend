import {
    CaptureUpdateAction,
    Excalidraw,
    MainMenu,
    reconcileElements,
    restoreElements,
} from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { Collaborator, ExcalidrawImperativeAPI, ExcalidrawProps, SocketId } from "@excalidraw/excalidraw/types";
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useSocket } from "../../contexts/SocketBaseContext";
import type { BoardElement, BoardPointer, PersonOnBoard } from "../../types/board";
import { useIsDark } from "../../utils/useIsDark";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import "./board.css";
import { BoardMotion } from "./boardMotion";
import { BoardPictures } from "./BoardPictures";
import BoardPointers, { type PointersHandle } from "./BoardPointers";
import { BoardSync, type BoardEvents, type BoardState, type Canvas } from "./BoardSync";
import { pointerColor } from "./pointerColor";

type RemoteElements = Parameters<typeof reconcileElements>[1];
type Pointer = Parameters<NonNullable<ExcalidrawProps["onPointerUpdate"]>>[0];

// Every third picture of most screens
const POINTER_MS = 45;

const UI_OPTIONS: ExcalidrawProps["UIOptions"] = {
    canvasActions: {
        // The board keeps itself, and has the colors of the app.
        loadScene: false,
        saveToActiveFile: false,
        export: false,
        toggleTheme: false,
        changeViewBackgroundColor: false,
    },
};

/** What the bar above the board can ask for. */
export interface BoardHandle {
    /** Moves to where this person points. False when they haven't pointed anywhere yet. */
    goTo: (userId: string) => boolean;
}

interface BoardCanvasProps {
    boardId: string;
    /** For the pointers of the others */
    nameOf: (userId: string) => string;
    handle: RefObject<BoardHandle | null>;
    onState: (state: BoardState) => void;
    onPeople: (people: PersonOnBoard[]) => void;
    onClosed: BoardEvents["onClosed"];
}

/** Everything that is on the board. An empty one starts in the same middle for a phone and a large screen. */
const lookAtAll = (api: ExcalidrawImperativeAPI) => {
    const elements = api.getSceneElements();
    if (elements.length > 0) return api.scrollToContent(elements, { fitToContent: true, animate: false });
    const { width, height } = api.getAppState();
    api.updateScene({ appState: { scrollX: width / 2, scrollY: height / 2 } });
};

/** How syncing reads and changes what Excalidraw shows. */
const canvasOf = (api: ExcalidrawImperativeAPI): Canvas & { motion: BoardMotion } => {
    let isFirst = true;
    const read = () => api.getSceneElementsIncludingDeleted() as unknown as readonly BoardElement[];

    const put = (changed: BoardElement[]) => {
        const here = api.getSceneElementsIncludingDeleted();
        const byId = new Map(here.map((element) => [element.id, element]));
        const elements = changed.flatMap((element) => {
            // Of what was deleted, only that is known.
            const mine = byId.get(element.id);
            if (element.isDeleted) return mine ? [{ ...mine, ...element }] : [];
            // Fills in what is missing, so that nothing the server lets through can break the board. One by one,
            // because in a list Excalidraw also gives them a new order.
            return restoreElements([element as unknown as ExcalidrawElement], null);
        });
        if (elements.length > 0) {
            api.updateScene({
                elements: reconcileElements(here, elements as unknown as RemoteElements, api.getAppState()),
                // Undo is for what this person did.
                captureUpdate: CaptureUpdateAction.NEVER,
            });
        }
        if (isFirst) lookAtAll(api);
        isFirst = false;
    };

    const motion = new BoardMotion({ read: (id) => read().find((element) => element.id === id), show: put });
    const show = (changed: BoardElement[], isLive = false) => {
        if (isLive) return motion.move(changed);
        motion.forget(changed.map(({ id }) => id));
        put(changed);
    };
    return { read, show, motion };
};

/** The board itself: Excalidraw, kept the same for everyone who has it open. Loaded when a board is opened. */
const BoardCanvas = ({ boardId, nameOf, handle, onState, onPeople, onClosed }: BoardCanvasProps) => {
    const { socket } = useSocket();
    const { showSnackBar } = useSnackBar();
    const isDark = useIsDark();
    const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
    // Excalidraw empties the board once while it starts, so nothing may be put on it before that.
    const [isReady, setIsReady] = useState(false);

    const sync = useRef<BoardSync | null>(null);
    const pictures = useRef<BoardPictures | null>(null);
    const [people, setPeople] = useState<PersonOnBoard[]>([]);
    const pointers = useRef(new Map<string, BoardPointer>());

    // The newest ones, so that the board isn't opened again when they change
    const events = useRef({ onState, onPeople, onClosed });
    useEffect(() => {
        events.current = { onState, onPeople, onClosed };
    }, [onState, onPeople, onClosed]);

    const others = useMemo(() => people.filter(({ socketId }) => socketId !== socket.id), [people, socket]);
    const pointersHandle = useRef<PointersHandle | null>(null);

    const showPeople = useCallback(() => {
        const collaborators = others.map(({ socketId, id }): [SocketId, Collaborator] => {
            const { x, y, tool, button } = pointers.current.get(socketId) ?? {};
            // BoardPointers shows where they point. Only the trail of a laser comes from Excalidraw.
            const isLaser = tool === "laser" && x !== undefined && y !== undefined;
            const pointer = isLaser ? { x, y, tool, renderCursor: false, laserColor: pointerColor(nameOf(id)) } : undefined;
            return [socketId as SocketId, { id, socketId: socketId as SocketId, username: nameOf(id), pointer, button }];
        });
        api?.updateScene({ collaborators: new Map(collaborators) });
    }, [api, others, nameOf]);

    const showPeopleNow = useRef(showPeople);
    useEffect(() => {
        showPeopleNow.current = showPeople;
        showPeople();
    }, [showPeople]);

    // Before the next screen is drawn, because Excalidraw forgets its elements when it closes.
    useLayoutEffect(() => {
        if (!api || !isReady) return;
        const canvas = canvasOf(api);
        const board = new BoardSync(socket, boardId, canvas, {
            onState: (state) => {
                if (state === "live") pictures.current?.tryAgain();
                events.current.onState(state);
            },
            onPeople: (now) => {
                const here = new Set(now.map(({ socketId }) => socketId));
                [...pointers.current.keys()].filter((id) => !here.has(id)).forEach((id) => pointers.current.delete(id));
                setPeople(now);
                events.current.onPeople(now);
            },
            onFiles: (files) => pictures.current?.receive(files),
            onPointer: (pointer) => {
                const before = pointers.current.get(pointer.socketId);
                pointers.current.set(pointer.socketId, pointer);
                pointersHandle.current?.move(pointer.socketId);
                if (pointer.tool === "laser" || before?.tool === "laser") showPeopleNow.current();
            },
            onFull: () => showSnackBar("This board is full. Start a new one to go on.", "error", 5000),
            onClosed: (reason) => events.current.onClosed(reason),
        });
        sync.current = board;
        pictures.current = new BoardPictures(api, board, () =>
            showSnackBar("The picture couldn't be sent to the others. Remove it and try again.", "error", 5000),
        );
        board.start();
        // This person may take hold of something that is still moving.
        const finish = () => canvas.motion.finish();
        document.addEventListener("pointerdown", finish, true);
        return () => {
            document.removeEventListener("pointerdown", finish, true);
            canvas.motion.stop();
            board.leave();
            sync.current = null;
            pictures.current = null;
        };
    }, [api, isReady, socket, boardId, showSnackBar]);

    // Closing the tab while something is still on its way
    useEffect(() => {
        const warn = (event: BeforeUnloadEvent) => {
            if (sync.current?.hasUnsent()) event.preventDefault();
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, []);

    useImperativeHandle(handle, () => ({
        goTo: (userId) => {
            const place = people.map(({ socketId, id }) => id === userId && pointers.current.get(socketId)).find((found) => !!found);
            if (!api || !place) return false;
            const { width, height, zoom } = api.getAppState();
            api.updateScene({
                appState: { scrollX: width / 2 / zoom.value - place.x, scrollY: height / 2 / zoom.value - place.y },
            });
            return true;
        },
    }), [api, people]);

    const lastPointer = useRef<{ at: number; button: string; timer?: ReturnType<typeof setTimeout> }>({ at: 0, button: "up" });
    const handlePointer = ({ pointer: { x, y, tool }, button, pointersMap }: Pointer) => {
        const last = lastPointer.current;
        // Two fingers move the board and point nowhere.
        if (pointersMap.size > 1) return;
        clearTimeout(last.timer);
        const send = () => {
            last.at = Date.now();
            last.button = button;
            sync.current?.point(x, y, tool, button);
        };
        const wait = button === last.button ? last.at + POINTER_MS - Date.now() : 0;
        // The last place isn't left out, so that the pointer stops where this person does.
        if (wait > 0) last.timer = setTimeout(send, wait);
        else send();
    };

    const handleChange = () => {
        if (!isReady) setIsReady(true);
        sync.current?.changed();
        pictures.current?.look();
    };

    return (
        <>
            <Excalidraw
                excalidrawAPI={setApi}
                onChange={handleChange}
                onPointerUpdate={handlePointer}
                theme={isDark ? "dark" : "light"}
                UIOptions={UI_OPTIONS}
                isCollaborating
                aiEnabled={false}
                autoFocus
            >
                <MainMenu>
                    <MainMenu.DefaultItems.SaveAsImage />
                    <MainMenu.DefaultItems.SearchMenu />
                    <MainMenu.DefaultItems.Help />
                    <MainMenu.Separator />
                    <MainMenu.DefaultItems.ClearCanvas />
                </MainMenu>
            </Excalidraw>
            {api && <BoardPointers api={api} people={others} pointers={pointers} nameOf={nameOf} handle={pointersHandle} />}
        </>
    );
};

export default BoardCanvas;
