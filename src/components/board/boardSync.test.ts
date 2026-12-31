import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Socket } from "socket.io-client";
import type { BoardChange, BoardElement, BoardFile, PersonOnBoard } from "../../types/board";
import { applyChange, isNewer, makeChange } from "./boardChanges";
import { BoardSync, type Canvas } from "./BoardSync";

const box = (id: string, more: Partial<BoardElement> = {}): BoardElement => ({
    id, type: "rectangle", x: 0, y: 0, width: 10, height: 10, version: 1, versionNonce: 5, isDeleted: false, ...more,
});

const pack = async (elements: BoardElement[]) => {
    const { body } = new Response(JSON.stringify(elements));
    return new Response(body?.pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Handler = (data?: unknown) => void;

/** One server with a board, as in services/board/ of the server, and a tab for each person. */
class FakeServer {
    elements = new Map<string, BoardElement>();
    tabs = new Map<string, FakeTab>();
    /** Everything that people sent, as text */
    sent: string[] = [];
    /** How long each way takes */
    delay = 2;
    changes: BoardChange[] = [];

    tab(id: string) {
        return new FakeTab(this, id);
    }
    people = (): PersonOnBoard[] => [...this.tabs.keys()].map((id) => ({ socketId: id, id }));
    tellPeople() {
        this.tabs.forEach((tab) => tab.receive("board:people", { boardId: "b", people: this.people() }));
    }
    async answer(tab: FakeTab, event: string, data: { changes: BoardChange[] }) {
        if (event === "board:join") {
            this.tabs.set(tab.id, tab);
            const scene = [...this.elements.values()];
            this.tellPeople();
            return { people: this.people(), files: [], scene: await pack(scene) };
        }
        if (event === "board:leave") {
            this.tabs.delete(tab.id);
            this.tellPeople();
        }
        if (event !== "board:change") return {};
        if (!this.tabs.has(tab.id)) return { error: "not-found" };

        this.changes.push(...data.changes);
        const accepted: BoardChange[] = [];
        const conflicts: object[] = [];
        for (const change of data.changes) {
            const current = this.elements.get(change.id);
            const next = applyChange(current, change);
            if (!next || !isNewer(next, current)) conflicts.push(current ?? { id: change.id });
            else {
                this.elements.set(change.id, next);
                accepted.push(change);
            }
        }
        this.tabs.forEach((other) => other !== tab && other.receive("board:changed", { boardId: "b", changes: accepted }));
        return { conflicts, refused: [], isFull: false };
    }
}

class FakeTab {
    connected = true;
    private readonly handlers = new Map<string, Set<Handler>>();
    readonly server: FakeServer;
    readonly id: string;
    constructor(server: FakeServer, id: string) {
        this.server = server;
        this.id = id;
    }
    get volatile() {
        return this;
    }
    on(event: string, handler: Handler) {
        this.handlers.set(event, (this.handlers.get(event) ?? new Set()).add(handler));
    }
    off(event: string, handler: Handler) {
        this.handlers.get(event)?.delete(handler);
    }
    tell(event: string, data?: unknown) {
        this.handlers.get(event)?.forEach((handler) => handler(data));
    }
    receive(event: string, data: unknown) {
        const copy: unknown = structuredClone(data);
        setTimeout(() => this.connected && this.tell(event, copy), this.server.delay);
    }
    emit(event: string, data: { changes: BoardChange[] }, answer?: (data: unknown) => void) {
        if (!this.connected) return;
        const text = JSON.stringify(data);
        this.server.sent.push(text);
        setTimeout(async () => {
            const result = await this.server.answer(this, event, JSON.parse(text));
            setTimeout(() => this.connected && answer?.(result), this.server.delay);
        }, this.server.delay);
    }
    loseConnection() {
        this.connected = false;
        this.server.tabs.delete(this.id);
        this.server.tellPeople();
        this.tell("disconnect");
    }
    comeBack() {
        this.connected = true;
        this.tell("connect");
    }
}

/** Someone with the board open. The canvas follows the rule of Excalidraw. */
const makePerson = (server: FakeServer, id: string) => {
    const tab = server.tab(id);
    const elements = new Map<string, BoardElement>();
    const canvas: Canvas = {
        read: () => [...elements.values()],
        show: (changed) =>
            changed.forEach((element) => {
                const mine = elements.get(element.id);
                if (isNewer(element, mine) && (mine || !element.isDeleted)) elements.set(element.id, { ...mine, ...element });
            }),
    };
    const events = {
        onState: vi.fn(), onPeople: vi.fn(), onFiles: vi.fn<(files: BoardFile[]) => void>(), onPointer: vi.fn(), onFull: vi.fn(), onClosed: vi.fn(),
    };
    const open = () => {
        const sync = new BoardSync(tab as unknown as Socket, "b", canvas, events);
        sync.start();
        return sync;
    };
    const person = {
        tab, elements, events, open,
        sync: open(),
        draw: (element: BoardElement) => {
            elements.set(element.id, element);
            person.sync.changed();
        },
        change: (elementId: string, fields: Partial<BoardElement>, versionNonce = Math.floor(Math.random() * 1e9)) => {
            const before = elements.get(elementId);
            if (before) person.draw({ ...before, ...fields, version: before.version + 1, versionNonce });
        },
    };
    return person;
};

const seen = (elements: Map<string, BoardElement>) =>
    [...elements.values()].filter(({ isDeleted }) => !isDeleted).map(({ id, x, version, versionNonce }) => ({ id, x, version, versionNonce })).sort((a, b) => a.id.localeCompare(b.id));

describe("a board on several screens", () => {
    let server: FakeServer;
    let asha: ReturnType<typeof makePerson>;
    let ben: ReturnType<typeof makePerson>;

    beforeEach(async () => {
        server = new FakeServer();
        server.elements.set("old", box("old"));
        asha = makePerson(server, "asha");
        ben = makePerson(server, "ben");
        await vi.waitFor(() => expect(server.people()).toHaveLength(2));
        await vi.waitFor(() => expect(ben.elements.has("old") && asha.elements.has("old")).toBe(true));
        await wait(20);
    });

    it("shows what the other one draws, changes and deletes", async () => {
        asha.draw(box("a"));
        await vi.waitFor(() => expect(ben.elements.has("a")).toBe(true));
        ben.change("a", { x: 40 });
        await vi.waitFor(() => expect(asha.elements.get("a")?.x).toBe(40));
        asha.change("a", { isDeleted: true });
        await vi.waitFor(() => expect(ben.elements.get("a")?.isDeleted).toBe(true));
        // Undo
        asha.change("a", { isDeleted: false });
        await vi.waitFor(() => expect(ben.elements.get("a")).toMatchObject({ isDeleted: false, x: 40, type: "rectangle" }));
    });

    it("knows who came while it was still loading", async () => {
        const cara = makePerson(server, "cara");
        // The answer of the server was written before Dev came, and arrives after that.
        const dev = makePerson(server, "dev");
        await vi.waitFor(() => expect(dev.events.onPeople).toHaveBeenCalled());
        await vi.waitFor(() => expect(cara.events.onPeople.mock.lastCall?.[0]).toHaveLength(4));
    });

    it("sends only what changed, and of a line only the new points", async () => {
        const points = [[0, 0], [1.23456, 2]];
        asha.draw(box("l", { type: "freedraw", points, pressures: [] }));
        await vi.waitFor(() => expect(ben.elements.has("l")).toBe(true));
        asha.change("l", { points: [...points, [3, 3.999]], width: 20 }, 7);
        await vi.waitFor(() => expect(ben.elements.get("l")?.points).toEqual([[0, 0], [1.23, 2], [3, 4]]));
        expect(server.changes.at(-1)).toEqual({
            id: "l", base: [1, 5], set: { width: 20, version: 2, versionNonce: 7 }, add: { points: [2, [[3, 4]]] },
        });
    });

    it("doesn't wait for the answer to one message before it sends the next", async () => {
        server.delay = 150;
        asha.draw(box("a", { x: 0 }));
        const steps = new Set<unknown>();
        for (let step = 1; step <= 40; step += 1) {
            asha.change("a", { x: step });
            await wait(15);
            steps.add(ben.elements.get("a")?.x);
        }
        // More than 600 ms: with one at a time, two or three would have arrived.
        expect(steps.size).toBeGreaterThan(5);
        await vi.waitFor(() => expect(ben.elements.get("a")?.x).toBe(40));
        expect(server.changes.filter(({ base }) => !base)).toHaveLength(1);
        await vi.waitFor(() => expect(asha.sync.hasUnsent()).toBe(false));
    });

    it("gives way at once when someone else was faster, with several messages on their way", async () => {
        asha.draw(box("a", { x: 0 }));
        await vi.waitFor(() => expect(ben.elements.has("a")).toBe(true));
        server.delay = 100;
        for (let step = 1; step <= 12; step += 1) {
            (step % 2 ? asha : ben).change("a", { x: step });
            await wait(30);
        }
        await vi.waitFor(() => {
            expect(asha.sync.hasUnsent() || ben.sync.hasUnsent()).toBe(false);
            expect(seen(asha.elements)).toEqual(seen(server.elements));
            expect(seen(ben.elements)).toEqual(seen(server.elements));
        }, 3000);
    });

    it("ends up the same everywhere when both change the same things at once, with lost connections in between", async () => {
        const people = [asha, ben, makePerson(server, "cara")];
        for (let step = 0; step < 300; step += 1) {
            const person = people[step % 3];
            const id = `e${step % 7}`;
            if (!person.elements.has(id)) person.draw(box(id, { versionNonce: step }));
            else if (step % 11 === 0) person.change(id, { isDeleted: !person.elements.get(id)?.isDeleted });
            else person.change(id, { x: step });
            if (step % 90 === 50) {
                person.tab.loseConnection();
                setTimeout(() => person.tab.comeBack(), 30);
            }
            if (step % 4 === 0) await wait(3);
        }
        await vi.waitFor(() => {
            expect(server.elements.size).toBe(8);
            people.forEach(({ elements }) => expect(seen(elements)).toEqual(seen(server.elements)));
        });
    });

    it("brings back to the server what it lost when it ended suddenly", async () => {
        asha.draw(box("a"));
        await vi.waitFor(() => expect(server.elements.has("a")).toBe(true));
        server.elements.clear();
        asha.tab.loseConnection();
        expect(asha.events.onState).toHaveBeenLastCalledWith("offline");
        asha.tab.comeBack();
        await vi.waitFor(() => expect([...server.elements.keys()].sort()).toEqual(["a", "old"]));
        expect(asha.events.onState).toHaveBeenLastCalledWith("live");
    });

    it("sends the last changes before it closes, also when the connection is lost", async () => {
        asha.draw(box("last"));
        asha.sync.leave();
        await vi.waitFor(() => expect(server.elements.has("last")).toBe(true));
        await vi.waitFor(() => expect(server.people().map(({ id }) => id)).toEqual(["ben"]));

        ben.tab.loseConnection();
        ben.draw(box("offline"));
        expect(ben.sync.hasUnsent()).toBe(true);
        ben.sync.leave();
        ben.tab.comeBack();
        await vi.waitFor(() => expect(server.elements.has("offline")).toBe(true));
        await vi.waitFor(() => expect(server.people()).toEqual([]));
    });

    it("goes on with what wasn't sent when the board is opened again without a connection", async () => {
        ben.tab.loseConnection();
        ben.draw(box("offline"));
        ben.sync.leave();
        ben.elements.clear();
        ben.sync = ben.open();
        expect(ben.elements.has("offline")).toBe(true);
        ben.tab.comeBack();
        await vi.waitFor(() => expect(asha.elements.has("offline")).toBe(true));
        expect(server.people()).toHaveLength(2);
    });

    it("keeps what others drew when someone opens a file over it", async () => {
        asha.elements.clear();
        asha.draw(box("from-file"));
        await vi.waitFor(() => expect(asha.elements.has("old")).toBe(true));
        await vi.waitFor(() => expect(ben.elements.has("from-file")).toBe(true));
        expect(server.elements.get("old")?.isDeleted).toBe(false);
    });

    it("doesn't send what can't be seen yet, or what the server didn't take", async () => {
        asha.draw(box("tiny", { width: 0, height: 0 }));
        const answer = vi.spyOn(server, "answer").mockResolvedValueOnce({ conflicts: [], refused: ["big"], isFull: true } as never);
        asha.draw(box("big"));
        await vi.waitFor(() => expect(asha.events.onFull).toHaveBeenCalledTimes(1));
        await wait(250);
        expect(answer).toHaveBeenCalledTimes(1);
        expect(server.elements.has("tiny")).toBe(false);
    });

    it("closes when the board was deleted", () => {
        asha.tab.tell("board:closed", { boardId: "other", reason: "deleted" });
        expect(asha.events.onClosed).not.toHaveBeenCalled();
        asha.tab.tell("board:closed", { boardId: "b", reason: "deleted" });
        expect(asha.events.onClosed).toHaveBeenCalledWith("deleted");
        expect(asha.sync.hasUnsent()).toBe(false);
    });

    it("tells where someone points only when others are there", async () => {
        const pointers = () => server.sent.filter((text) => text.includes('"tool"'));
        asha.sync.point(1.234, 2, "laser", "down");
        expect(pointers()).toEqual([JSON.stringify({ boardId: "b", x: 1.2, y: 2, tool: "laser", button: "down" })]);
        ben.sync.leave();
        await vi.waitFor(() => expect(asha.events.onPeople).toHaveBeenLastCalledWith([{ socketId: "asha", id: "asha" }]));
        asha.sync.point(5, 5, "pointer", "up");
        expect(pointers()).toHaveLength(1);
    });
});

describe("a change", () => {
    it("takes someone from what they know to what is there now", () => {
        const before = box("a", { points: [[0, 0], [1, 1]], groupIds: ["g"], pressures: [0.5, 0.25] });
        const after = { ...before, points: [[0, 0], [9, 9]], pressures: [0.5, 0.25, 0.75], groupIds: ["g"], version: 2, link: null };
        const change = makeChange(after, before);
        expect(change).toEqual({
            id: "a", base: [1, 5], set: { points: [[0, 0], [9, 9]], version: 2, link: null }, add: { pressures: [2, [0.75]] },
        });
        expect(applyChange(before, change)).toEqual(after);
        expect(applyChange({ ...before, version: 9 }, change)).toBeUndefined();
        expect(applyChange(undefined, makeChange(after, undefined))).toEqual(after);
    });
});
