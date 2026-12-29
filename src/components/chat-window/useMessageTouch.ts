import type { TouchEvent } from "react";
import { useLongPress } from "./useLongPress";
import { useSwipeToReply } from "./useSwipeToReply";

/**
 * What a finger does on a message: holding still opens the menu, a swipe to the
 * right starts a reply, and up or down is left to the browser for scrolling.
 */
export const useMessageTouch = (onHold: () => void, onSwipe?: () => void) => {
    const swipe = useSwipeToReply(onSwipe);
    const hold = useLongPress(() => {
        swipe.cancel();
        navigator.vibrate?.(12);
        onHold();
    });

    return {
        rowRef: swipe.rowRef,
        iconRef: swipe.iconRef,
        handlers: {
            onContextMenu: hold.onContextMenu,
            onTouchStart: (event: TouchEvent) => {
                hold.onTouchStart(event);
                swipe.onTouchStart(event);
            },
            onTouchMove: (event: TouchEvent) => {
                hold.onTouchMove(event);
                swipe.onTouchMove(event);
            },
            onTouchEnd: (event: TouchEvent) => {
                hold.onTouchEnd(event);
                swipe.onTouchEnd(event);
            },
            onTouchCancel: () => {
                hold.onTouchCancel();
                swipe.onTouchCancel();
            },
        },
    };
};
