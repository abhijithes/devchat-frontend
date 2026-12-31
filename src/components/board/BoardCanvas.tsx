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
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useSocket } from "../../contexts/SocketBaseContext";
import type { BoardElement, BoardPointer, PersonOnBoard } from "../../types/board";
import { useIsDark } from "../../utils/useIsDark";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import "./board.css";
import { BoardPictures } from "./BoardPictures";
import { BoardSync, type BoardEvents, type BoardState, type Canvas } from "./BoardSync";

type RemoteElements = Parameters<typeof reconcileElements>[1];
type Pointer = Parameters<NonNullable<ExcalidrawProps["onPointerUpdate"]>>[0];

const POINTER_MS = 60;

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
const canvasOf = (api: ExcalidrawImperativeAPI): Canvas => {
    let isFirst = true;

    const show = (changed: BoardElement[]) => {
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

    return { read: () => api.getSceneElementsIncludingDeleted() as unknown as readonly BoardElement[], show };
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

    const showPeople = useCallback(() => {
        const others = people.filter(({ socketId }) => socketId !== socket.id);
        const collaborators = others.map(({ socketId, id }): [SocketId, Collaborator] => {
            const { x, y, tool, button } = pointers.current.get(socketId) ?? {};
            const pointer = x === undefined || y === undefined ? undefined : { x, y, tool: tool ?? "pointer" };
            return [socketId as SocketId, { id, socketId: socketId as SocketId, username: nameOf(id), pointer, button }];
        });
        api?.updateScene({ collaborators: new Map(collaborators) });
    }, [api, people, nameOf, socket]);

    const showPeopleNow = useRef(showPeople);
    useEffect(() => {
        showPeopleNow.current = showPeople;
        showPeople();
    }, [showPeople]);

    // Before the next screen is drawn, because Excalidraw forgets its elements when it closes.
    useLayoutEffect(() => {
        if (!api || !isReady) return;
        const board = new BoardSync(socket, boardId, canvasOf(api), {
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
                pointers.current.set(pointer.socketId, pointer);
                showPeopleNow.current();
            },
            onFull: () => showSnackBar("This board is full. Start a new one to go on.", "error", 5000),
            onClosed: (reason) => events.current.onClosed(reason),
        });
        sync.current = board;
        pictures.current = new BoardPictures(api, board, () =>
            showSnackBar("The picture couldn't be sent to the others. Remove it and try again.", "error", 5000),
        );
        board.start();
        return () => {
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

    const lastPointer = useRef({ at: 0, button: "up" });
    const handlePointer = ({ pointer, button, pointersMap }: Pointer) => {
        const now = Date.now();
        const last = lastPointer.current;
        // Two fingers move the board and point nowhere.
        if (pointersMap.size > 1 || (now - last.at < POINTER_MS && button === last.button)) return;
        lastPointer.current = { at: now, button };
        sync.current?.point(pointer.x, pointer.y, pointer.tool, button);
    };

    const handleChange = () => {
        if (!isReady) setIsReady(true);
        sync.current?.changed();
        pictures.current?.look();
    };

    return (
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
    );
};

export default BoardCanvas;
