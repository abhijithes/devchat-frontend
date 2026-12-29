import { useEffect, useRef, type TouchEvent, type UIEvent } from "react";

const HOLD_MS = 450;
// A finger is never quite still. Further than this, it is scrolling.
const MOVE_PX = 10;

/** Handlers for something that opens when a finger is held on it. A mouse does nothing here. */
export const useLongPress = (onHold: () => void) => {
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const start = useRef({ x: 0, y: 0 });
    const isTouching = useRef(false);
    const isHeld = useRef(false);

    useEffect(() => () => clearTimeout(timer.current), []);

    const stop = () => {
        clearTimeout(timer.current);
        isTouching.current = false;
    };

    return {
        onTouchStart: (event: TouchEvent) => {
            stop();
            isHeld.current = false;
            // A link has the browser's own menu, and so has a picture that is open.
            if (event.touches.length > 1 || (event.target as Element).closest('a, [role="dialog"]')) return;
            isTouching.current = true;
            start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
            timer.current = setTimeout(() => {
                isHeld.current = true;
                onHold();
            }, HOLD_MS);
        },
        onTouchMove: (event: TouchEvent) => {
            const { clientX, clientY } = event.touches[0];
            if (Math.hypot(clientX - start.current.x, clientY - start.current.y) > MOVE_PX) clearTimeout(timer.current);
        },
        onTouchEnd: (event: TouchEvent) => {
            stop();
            // Otherwise lifting the finger would press what has just opened under it.
            if (isHeld.current) event.preventDefault();
        },
        onTouchCancel: stop,
        // The browser's own menu, for example on a picture
        onContextMenu: (event: UIEvent) => {
            if (isTouching.current) event.preventDefault();
        },
    };
};
