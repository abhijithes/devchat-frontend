import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useCallback, useEffect, useImperativeHandle, useRef, type RefObject } from "react";
import type { BoardPointer, PersonOnBoard } from "../../types/board";
import { Pace } from "./boardMotion";
import { pointerColor } from "./pointerColor";

const WIDTH = 14;
const HEIGHT = 20;

export interface PointersHandle {
    /** This person points somewhere else now. */
    move: (socketId: string) => void;
}

interface BoardPointersProps {
    api: ExcalidrawImperativeAPI;
    /** The others on the board */
    people: PersonOnBoard[];
    /** Where each of them points, by socketId */
    pointers: RefObject<Map<string, BoardPointer>>;
    nameOf: (userId: string) => string;
    handle: RefObject<PointersHandle | null>;
}

/**
 * The pointers of the others. Excalidraw can draw them too, but it draws the whole layer again for each step,
 * and jumps. Here the browser moves them by itself.
 */
const BoardPointers = ({ api, people, pointers, nameOf, handle }: BoardPointersProps) => {
    const tags = useRef(new Map<string, HTMLDivElement>());
    const paces = useRef(new Map<string, Pace>());

    const place = useCallback((socketId: string, glideMs: number) => {
        const pointer = pointers.current.get(socketId);
        const tag = tags.current.get(socketId);
        if (!pointer || !tag) return;
        const { scrollX, scrollY, zoom, width, height } = api.getAppState();
        const x = (pointer.x + scrollX) * zoom.value;
        const y = (pointer.y + scrollY) * zoom.value;
        // Someone who points outside of what can be seen here waits at the edge.
        const seenX = Math.min(Math.max(x, 0), Math.max(0, width - WIDTH));
        const seenY = Math.min(Math.max(y, 0), Math.max(0, height - HEIGHT));

        const wasHidden = tag.hidden;
        tag.hidden = false;
        tag.style.transition = glideMs > 0 && !wasHidden ? `transform ${Math.round(glideMs)}ms linear` : "none";
        tag.style.transform = `translate3d(${seenX}px, ${seenY}px, 0)`;
        tag.toggleAttribute("data-away", seenX !== x || seenY !== y);
        tag.toggleAttribute("data-down", pointer.button === "down");
    }, [api, pointers]);

    useImperativeHandle(handle, () => ({
        move: (socketId) => {
            const pace = paces.current.get(socketId) ?? new Pace();
            paces.current.set(socketId, pace);
            place(socketId, pace.next(performance.now()));
        },
    }), [place]);

    // When this person moves the board, they go with it at once.
    useEffect(() => {
        const placeAll = () => people.forEach(({ socketId }) => place(socketId, 0));
        placeAll();
        return api.onScrollChange(placeAll);
    }, [api, people, place]);

    // On the drawing, and below the tools of Excalidraw, which are one layer higher
    return (
        <div aria-hidden="true" className="absolute inset-0 z-[3] overflow-hidden pointer-events-none">
            {people.map(({ socketId, id }) => {
                const name = nameOf(id);
                return (
                    <div
                        key={socketId}
                        hidden
                        ref={(tag) => {
                            if (tag) tags.current.set(socketId, tag);
                            else tags.current.delete(socketId);
                        }}
                        style={{ color: pointerColor(name) }}
                        className="group absolute top-0 left-0 will-change-transform data-away:opacity-40"
                    >
                        <span className="absolute -top-3.5 -left-3.5 size-7 rounded-full border-2 border-current opacity-0 scale-50 transition-[opacity,scale] duration-150 group-data-down:opacity-60 group-data-down:scale-100" />
                        <svg width={WIDTH} height={HEIGHT} viewBox="0 0 14 20" className="absolute top-0 left-0 drop-shadow-sm">
                            <path d="M1 1v15l4-3.6 7.6-.9z" fill="currentColor" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
                        </svg>
                        <span className="absolute top-4.5 left-2.5 max-w-36 truncate rounded-full bg-current px-2 py-0.5 text-xs font-medium whitespace-nowrap group-data-away:hidden">
                            <span className="text-[#fff]">{name}</span>
                        </span>
                    </div>
                );
            })}
        </div>
    );
};

export default BoardPointers;
