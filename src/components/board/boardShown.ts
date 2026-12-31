import { useSyncExternalStore } from "react";

// Whether a whiteboard covers the chat. The call then moves into the bar of the board, and new messages
// aren't taken as read, because nobody sees them.

const listeners = new Set<() => void>();
let isShown = false;

export const isBoardShown = () => isShown;

export const setBoardShown = (value: boolean) => {
    isShown = value;
    listeners.forEach((listener) => listener());
};

export const watchBoardShown = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

export const useIsBoardShown = () => useSyncExternalStore(watchBoardShown, isBoardShown);
