import { act } from "@testing-library/react";

type Handler = (data?: unknown) => void;

const handlers = new Map<string, Set<Handler>>();

/** Stands in for the Socket.IO connection. `sent` holds what the app emitted. */
export const fakeSocket = {
    /** Set by the app. Socket.IO calls it for every new connection. */
    auth: ((send) => send({})) as (send: (data: { token?: string | null }) => void) => void,
    /** The token of each connection the app asked for. */
    connections: [] as (string | null | undefined)[],
    connected: true,
    sent: [] as { event: string; data: unknown }[],
    connect: () => {
        fakeSocket.auth(({ token }) => fakeSocket.connections.push(token));
        return fakeSocket;
    },
    disconnect: () => fakeSocket,
    /** How the server answers an event that asks for that. */
    answers: new Map<string, (data: unknown) => unknown>(),
    emit: (event: string, data?: unknown, answer?: (data: unknown) => void) => {
        fakeSocket.sent.push({ event, data });
        const find = fakeSocket.answers.get(event);
        if (answer && find) queueMicrotask(() => answer(find(data)));
    },
    get volatile() {
        return fakeSocket;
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
        fakeSocket.answers.clear();
        fakeSocket.sent = [];
        fakeSocket.connections = [];
    },
};
