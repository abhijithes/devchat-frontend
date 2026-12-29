import { useRef, type TouchEvent } from "react";
import { prefersLessMotion } from "../../utils/motion";

// Shorter than this could still become a scroll.
const START_PX = 10;
// The message follows a little slower than the finger, up to MAX_PX. From FAR_PX, letting go starts the reply.
const FOLLOW = 0.75;
const FAR_PX = 52;
const MAX_PX = 84;
// Android goes back when a finger comes in from the side of the screen.
const EDGE_PX = 24;

/**
 * A swipe to the right on a message starts a reply. Put `rowRef` on what moves, and
 * `iconRef` on the arrow that comes out behind it. Up and down stays with the browser:
 * the touched element needs the class "touch-pan-y".
 */
export const useSwipeToReply = (onReply?: () => void) => {
    const rowRef = useRef<HTMLDivElement>(null);
    const iconRef = useRef<HTMLSpanElement>(null);
    const swipe = useRef<{ x: number; y: number; isOn: boolean; isFar: boolean } | null>(null);

    const show = (distance: number, isFar: boolean) => {
        const [row, icon] = [rowRef.current, iconRef.current];
        if (!row || !icon) return;
        const part = Math.min(1, distance / FAR_PX);
        row.style.transform = distance ? `translateX(${distance}px)` : "";
        icon.style.opacity = `${part}`;
        icon.style.scale = `${0.6 + 0.4 * part}`;
        icon.toggleAttribute("data-far", isFar);
    };

    const end = () => {
        if (swipe.current?.isOn && rowRef.current) {
            rowRef.current.style.transition = prefersLessMotion() ? "" : "transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1)";
            show(0, false);
        }
        swipe.current = null;
    };

    return {
        rowRef,
        iconRef,
        cancel: end,
        onTouchStart: ({ touches, target }: TouchEvent) => {
            swipe.current = null;
            const { clientX: x, clientY: y } = touches[0];
            const isAtEdge = x < EDGE_PX || x > window.innerWidth - EDGE_PX;
            // Long code moves sideways by itself.
            const isTaken = (target as Element).closest('.overflow-x-auto, input, [role="dialog"]');
            if (onReply && touches.length === 1 && !isAtEdge && !isTaken) swipe.current = { x, y, isOn: false, isFar: false };
        },
        onTouchMove: ({ touches }: TouchEvent) => {
            const current = swipe.current;
            if (!current) return;
            const x = touches[0].clientX - current.x;
            const y = touches[0].clientY - current.y;
            if (!current.isOn) {
                if (Math.hypot(x, y) <= START_PX) return;
                if (x < 1.4 * Math.abs(y)) {
                    swipe.current = null;
                    return;
                }
                current.isOn = true;
                if (rowRef.current) rowRef.current.style.transition = "none";
            }

            const distance = Math.max(0, Math.min(MAX_PX, x * FOLLOW));
            const isFar = distance >= FAR_PX;
            if (isFar && !current.isFar) navigator.vibrate?.(8);
            current.isFar = isFar;
            show(distance, isFar);
        },
        onTouchEnd: (event: TouchEvent) => {
            const { isOn = false, isFar = false } = swipe.current ?? {};
            end();
            if (!isOn) return;
            // Otherwise a link or picture under the finger would open.
            event.preventDefault();
            if (isFar) onReply?.();
        },
        onTouchCancel: end,
    };
};
