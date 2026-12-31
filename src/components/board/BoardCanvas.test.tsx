import type { ExcalidrawImperativeAPI, ExcalidrawProps } from "@excalidraw/excalidraw/types";
import { act, screen, waitFor } from "@testing-library/react";
import { createRef } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp, signIn } from "../../test/helpers";
import { fakeSocket } from "../../test/socket";
import type { BoardChange, BoardElement } from "../../types/board";
import type { BoardHandle } from "./BoardCanvas";

// The real Excalidraw, on a canvas that draws nothing: jsdom has none.
const excalidraw = vi.hoisted(() => ({ api: null as unknown }));
vi.mock("@excalidraw/excalidraw", async (load) => {
    const real = await load<typeof import("@excalidraw/excalidraw")>();
    const { createElement } = await import("react");
    const Excalidraw = (props: ExcalidrawProps) =>
        createElement(real.Excalidraw, {
            ...props,
            excalidrawAPI: (api) => {
                excalidraw.api = api;
                props.excalidrawAPI?.(api);
            },
        });
    return { ...real, Excalidraw };
});

const drawNothing = () =>
    new Proxy({} as Record<string | symbol, unknown>, {
        get: (target, name) => {
            if (name in target) return target[name];
            if (name === "measureText") return (text: string) => ({ width: text.length * 8 });
            if (name === "canvas") return document.createElement("canvas");
            return () => {};
        },
    });

const installCanvas = () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(drawNothing as never);
    vi.stubGlobal("Path2D", class {});
    vi.stubGlobal("FontFace", class {
        status = "loaded";
        unicodeRange = "U+0-FF";
        load = async () => this;
    });
    Object.defineProperty(document, "fonts", {
        configurable: true,
        value: Object.assign(new EventTarget(), { add: () => {}, has: () => true, check: () => true, load: async () => [] }),
    });
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} }));
};

signIn();
// Excalidraw asks the canvas what it can do as soon as it is loaded.
installCanvas();
const { UsersInChatProvider } = await import("../../contexts/chatListContext");
const { SocketBaseProvider } = await import("../../contexts/SocketBaseContext");
const { default: BoardCanvas } = await import("./BoardCanvas");

const box = (id: string, more: Partial<BoardElement> = {}): BoardElement => ({
    id, type: "rectangle", x: 10, y: 20, width: 100, height: 50, angle: 0, version: 3, versionNonce: 50, isDeleted: false,
    index: "a1", strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid",
    roughness: 1, opacity: 100, seed: 1, groupIds: [], frameId: null, roundness: null, boundElements: null, updated: 1, link: null,
    locked: false, ...more,
});

const pack = async (elements: BoardElement[]) => {
    const { body } = new Response(JSON.stringify(elements));
    return new Response(body?.pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
};

const api = () => excalidraw.api as ExcalidrawImperativeAPI;
const shown = () => api().getSceneElements().map(({ id }) => id);
const sentChanges = () =>
    fakeSocket.sent.filter(({ event }) => event === "board:change").flatMap(({ data }) => (data as { changes: BoardChange[] }).changes);
const people = [{ socketId: "tab-1", id: "u-me" }, { socketId: "tab-2", id: "u-ben" }];

describe("the board, in the real Excalidraw", () => {
    const handle = createRef<BoardHandle | null>();
    const events = { onState: vi.fn(), onPeople: vi.fn(), onClosed: vi.fn() };

    const open = async (elements: BoardElement[]) => {
        const scene = await pack(elements);
        fakeSocket.answers.set("board:join", () => ({ people, files: [], scene }));
        fakeSocket.answers.set("board:change", () => ({ conflicts: [], refused: [], isFull: false }));
        const view = renderApp(
            <UsersInChatProvider>
                <SocketBaseProvider>
                    <div style={{ width: 1000, height: 700 }}>
                        <BoardCanvas boardId="b-1" nameOf={(id) => (id === "u-ben" ? "Ben" : "Someone")} handle={handle} {...events} />
                    </div>
                </SocketBaseProvider>
            </UsersInChatProvider>,
        );
        await waitFor(() => expect(events.onState).toHaveBeenLastCalledWith("live"));
        return view;
    };

    beforeEach(() => {
        signIn();
        Object.assign(fakeSocket, { id: "tab-1" });
        installCanvas();
        Object.values(events).forEach((event) => event.mockClear());
    });

    it("shows what is on it, and what others change", async () => {
        await open([box("a"), box("gone", { isDeleted: true })]);
        await waitFor(() => expect(shown()).toEqual(["a"]));

        fakeSocket.receive("board:changed", { boardId: "b-1", changes: [{ id: "a", base: [3, 50], set: { x: 70, version: 4, versionNonce: 1 } }] });
        // It moves there, and undo and syncing only know the place where it ends.
        expect(api().getSceneElements()[0].x).toBe(10);
        await waitFor(() => expect(api().getSceneElements()[0]).toMatchObject({ x: 70, width: 100, version: 4, versionNonce: 1 }));
        const { id, ...fields } = box("b", { index: "a2", type: "text", text: "Plan", originalText: "Plan", fontSize: 20, fontFamily: 5, textAlign: "left", verticalAlign: "top", containerId: null, autoResize: true, lineHeight: 1.25 });
        fakeSocket.receive("board:changed", { boardId: "b-1", changes: [{ id, set: fields }] });
        expect(shown()).toEqual(["a", "b"]);
        fakeSocket.receive("board:changed", { boardId: "b-1", changes: [{ id: "a", base: [4, 1], set: { isDeleted: true, version: 5, versionNonce: 2 } }] });
        expect(shown()).toEqual(["b"]);
        // What came from others isn't sent back.
        await new Promise((resolve) => setTimeout(resolve, 300));
        expect(sentChanges()).toEqual([]);
    });

    it("sends what this person draws: whole at first, and then only the changes", async () => {
        const { convertToExcalidrawElements, CaptureUpdateAction, newElementWith } = await import("@excalidraw/excalidraw");
        await open([]);
        const [drawn] = convertToExcalidrawElements([{ type: "rectangle", x: 5, y: 6, width: 30, height: 40 }]);
        act(() => api().updateScene({ elements: [drawn], captureUpdate: CaptureUpdateAction.IMMEDIATELY }));
        await waitFor(() => expect(sentChanges()).toHaveLength(1));
        expect(sentChanges()[0]).toMatchObject({ id: drawn.id, set: { type: "rectangle", x: 5, y: 6, width: 30, height: 40 } });
        expect(sentChanges()[0].base).toBeUndefined();

        const [now] = api().getSceneElements();
        act(() => api().updateScene({ elements: [newElementWith(now, { x: 9 })], captureUpdate: CaptureUpdateAction.IMMEDIATELY }));
        await waitFor(() => expect(sentChanges()).toHaveLength(2));
        const { base, set } = sentChanges()[1];
        expect(base).toEqual([now.version, now.versionNonce]);
        expect(Object.keys(set).sort()).toEqual(["updated", "version", "versionNonce", "x"].filter((field) => field !== "updated" || "updated" in set));
    });

    it("shows where the others point, and moves there", async () => {
        await open([box("a")]);
        const pointer = { boardId: "b-1", socketId: "tab-2", x: 500, y: 400, tool: "pointer", button: "up" };
        expect(handle.current?.goTo("u-ben")).toBe(false);
        const tag = screen.getByText("Ben").closest<HTMLElement>("div[hidden]");
        fakeSocket.receive("board:pointer", pointer);
        expect(tag?.hidden).toBe(false);
        expect(tag?.style.transition).toBe("none");
        const first = tag?.style.transform;
        fakeSocket.receive("board:pointer", { ...pointer, x: 520, button: "down" });
        expect(tag?.style.transition).toMatch(/^transform \d+ms linear$/);
        expect(tag?.hasAttribute("data-down")).toBe(true);
        expect(first).toMatch(/^translate3d/);
        // Excalidraw only draws the trail of a laser.
        expect([...api().getAppState().collaborators.values()].map(({ pointer: drawn }) => drawn)).toEqual([undefined]);

        fakeSocket.receive("board:pointer", { ...pointer, tool: "laser", button: "down" });
        const [collaborator, ...more] = [...api().getAppState().collaborators.values()];
        expect(more).toEqual([]);
        expect(collaborator).toMatchObject({ username: "Ben", pointer: { x: 500, y: 400, tool: "laser", renderCursor: false }, button: "down" });
        act(() => expect(handle.current?.goTo("u-ben")).toBe(true));
        const { width, scrollX, zoom } = api().getAppState();
        expect(scrollX).toBeCloseTo(width / 2 / zoom.value - 500);
    });

    it("sends the last changes when it is closed", async () => {
        const { convertToExcalidrawElements } = await import("@excalidraw/excalidraw");
        const { unmount } = await open([]);
        act(() => api().updateScene({ elements: convertToExcalidrawElements([{ type: "ellipse", x: 1, y: 1, width: 9, height: 9 }]) }));
        unmount();
        await waitFor(() => expect(sentChanges()).toHaveLength(1));
        await waitFor(() => expect(fakeSocket.sent.at(-1)).toEqual({ event: "board:leave", data: { boardId: "b-1" } }));
    });

    it("tells when the board was deleted", async () => {
        await open([box("a")]);
        fakeSocket.receive("board:closed", { boardId: "b-1", reason: "deleted" });
        expect(events.onClosed).toHaveBeenCalledWith("deleted");
    });
});
