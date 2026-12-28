import { act } from "@testing-library/react";

type Handler = (data?: unknown) => void;

const handlers = new Map<string, Set<Handler>>();

/** Stands in for the Socket.IO connection. `sent` holds what the app emitted. */
export const fakeSocket = {
    auth: {} as Record<string, unknown>,
    sent: [] as { event: string; data: unknown }[],
    connect: () => fakeSocket,
    disconnect: () => fakeSocket,
    emit: (event: string, data?: unknown) => {
        fakeSocket.sent.push({ event, data });
    },
    on: (event: string, handler: Handler) => {
        if (!handlers.has(event)) handlers.set(event, new Set());
        handlers.get(event)?.add(handler);
    },
    off: (event: string, handler?: Handler) => {
        if (handler) handlers.get(event)?.delete(handler);
        else handlers.delete(event);
    },
    /** Pretend the server sent this event. */
    receive: (event: string, data?: unknown) => {
        act(() => handlers.get(event)?.forEach((handler) => handler(data)));
    },
    reset: () => {
        handlers.clear();
        fakeSocket.sent = [];
    },
};
