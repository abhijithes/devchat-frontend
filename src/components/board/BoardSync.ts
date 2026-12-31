import type { Socket } from "socket.io-client";
import type { BoardChange, BoardElement, BoardFile, BoardPointer, PersonOnBoard } from "../../types/board";
import { applyChange, asKnown, isNewer, isTiny, makeChange } from "./boardChanges";

// How long to wait before the next changes are sent. Alone, nobody waits for them, so they only have to be saved.
const TOGETHER_MS = 50;
const ALONE_MS = 1500;
const ANSWER_MS = 15_000;
// The server closes a connection that sends more than 1 MB at once.
const MAX_MESSAGE = 200_000;
// How many messages can be on their way at once. That is enough for 600 ms to the server and back. A slower
// connection sends less often, and more at once.
const MAX_ON_WAY = 12;

/** What someone draws on. Excalidraw in the app, and a plain list in tests. */
export interface Canvas {
    /** Everything on it, also what was deleted. */
    read: () => readonly BoardElement[];
    /**
     * Puts what others changed on it. Something newer that is there already stays. `isLive` is for what someone
     * does right now, and can be shown as a movement.
     */
    show: (changed: BoardElement[], isLive?: boolean) => void;
}

export type BoardState = "opening" | "live" | "offline";

export interface BoardEvents {
    onState: (state: BoardState) => void;
    onPeople: (people: PersonOnBoard[]) => void;
    /** All pictures after joining, and then each new one. */
    onFiles: (files: BoardFile[]) => void;
    onPointer: (pointer: BoardPointer) => void;
    /** There is no room for what this person draws. */
    onFull: () => void;
    /** It was deleted, or this person isn't in the chat any more. */
    onClosed: (reason: "deleted" | "not-found") => void;
}

interface JoinAnswer {
    error?: string;
    people: PersonOnBoard[];
    files: BoardFile[];
    /** The elements as gzipped JSON */
    scene: ArrayBuffer;
}
interface ChangeAnswer {
    error?: string;
    conflicts: (BoardElement | { id: string; version?: undefined })[];
    refused: string[];
    isFull: boolean;
}

const unpack = async (scene: ArrayBuffer): Promise<BoardElement[]> => {
    const bytes = new Response(scene).body;
    return bytes ? new Response(bytes.pipeThrough(new DecompressionStream("gzip"))).json() : [];
};

/** What was sent last of an element, and isn't answered yet. */
interface OnWay {
    element: BoardElement;
    /** The numbers of the first and last message in a row, each made from the one before. */
    first: number;
    last: number;
}

const versionOf = ({ version, versionNonce }: BoardElement) => `${version}.${versionNonce}`;

/** Boards that were closed while something was still on its way. */
const closing = new Map<string, BoardSync>();

/**
 * Keeps one board the same on every screen. It remembers what the server has, compares that with the canvas,
 * and sends what is newer here. After a lost connection it does the same, so nothing has to be repeated.
 */
export class BoardSync {
    private readonly socket: Socket;
    private readonly boardId: string;
    private canvas: Canvas;
    private readonly events: BoardEvents;

    private state: BoardState = "opening";
    /** The elements as the server had them when it sent the last message that arrived here. */
    private known = new Map<string, BoardElement>();
    /** What the server will have once it gets everything that was sent. */
    private onWay = new Map<string, OnWay>();
    /** The messages without an answer, with their length. */
    private unanswered = new Map<number, number>();
    private messages = 0;
    /** What the server doesn't take, with the version, so that it isn't sent again and again. */
    private refused = new Map<string, string>();
    /** Changes that arrive before the board itself is there. */
    private early: BoardChange[] | null = null;
    /** Counts the times the board was joined, so that an answer from before that is left out. */
    private round = 0;
    /** Pictures that are being uploaded */
    private uploads = 0;
    private isEnding = false;
    private isOver = false;
    private people: PersonOnBoard[] = [];
    private timer: ReturnType<typeof setTimeout> | undefined;
    private lastSent = 0;

    constructor(socket: Socket, boardId: string, canvas: Canvas, events: BoardEvents) {
        this.socket = socket;
        this.boardId = boardId;
        this.canvas = canvas;
        this.events = events;
    }

    start() {
        // It was closed a moment ago without a connection. What wasn't sent then goes on here.
        const before = closing.get(this.boardId);
        if (before) {
            this.canvas.show(before.canvas.read().map((element) => ({ ...element })));
            before.end();
        }
        this.socket.on("connect", this.join);
        this.socket.on("disconnect", this.onDisconnect);
        this.socket.on("board:changed", this.onChanged);
        this.socket.on("board:people", this.onPeople);
        this.socket.on("board:pointer", this.onPointer);
        this.socket.on("board:file", this.onFile);
        this.socket.on("board:closed", this.onClosed);
        if (this.socket.connected) this.join();
        else this.setState("offline");
    }

    /** Something changed on the canvas. Can be called as often as it likes to. */
    changed = () => {
        if (this.timer || this.isOver) return;
        const wait = this.isAlone() ? ALONE_MS : TOGETHER_MS;
        this.timer = setTimeout(this.send, Math.max(0, this.lastSent + wait - Date.now()));
    };

    /** Shows the others where this person points. */
    point(x: number, y: number, tool: BoardPointer["tool"], button: BoardPointer["button"]) {
        if (this.state !== "live" || this.isAlone()) return;
        const round = (value: number) => Math.round(value * 10) / 10;
        this.socket.volatile.emit("board:pointer", { boardId: this.boardId, x: round(x), y: round(y), tool, button });
    }

    /** Stays on the board until this is done, also when the person leaves meanwhile. */
    async waitFor<Result>(upload: Promise<Result>) {
        this.uploads += 1;
        try {
            return await upload;
        } finally {
            this.uploads -= 1;
            if (this.isEnding) this.send();
        }
    }

    /** Tells the others about a picture that was uploaded. False when that didn't work. */
    addFile(file: BoardFile) {
        return new Promise<boolean>((resolve) => {
            if (this.state !== "live" || this.isOver) return resolve(false);
            const timer = setTimeout(() => resolve(false), ANSWER_MS);
            this.socket.emit("board:file", { boardId: this.boardId, file }, (answer: { error?: string }) => {
                clearTimeout(timer);
                resolve(!answer.error);
            });
        });
    }

    /** Whether something here hasn't reached the server. */
    hasUnsent = () => !this.isOver && (this.unanswered.size > 0 || this.uploads > 0 || this.collect().changes.length > 0);

    /** Leaves the board. What isn't sent yet still goes out first, also after a lost connection. */
    leave() {
        if (this.isOver) return;
        const last = this.canvas.read().map((element) => ({ ...element }));
        this.canvas = { read: () => last, show: () => {} };
        this.isEnding = true;
        closing.set(this.boardId, this);
        clearTimeout(this.timer);
        this.timer = undefined;
        if (this.state === "live") this.send();
        else if (!this.hasUnsent()) this.end();
    }

    private end() {
        if (this.isOver) return;
        this.isOver = true;
        clearTimeout(this.timer);
        if (closing.get(this.boardId) === this) closing.delete(this.boardId);
        this.socket.off("connect", this.join);
        this.socket.off("disconnect", this.onDisconnect);
        this.socket.off("board:changed", this.onChanged);
        this.socket.off("board:people", this.onPeople);
        this.socket.off("board:pointer", this.onPointer);
        this.socket.off("board:file", this.onFile);
        this.socket.off("board:closed", this.onClosed);
        if (this.socket.connected) this.socket.emit("board:leave", { boardId: this.boardId });
    }

    private setState(state: BoardState) {
        this.state = state;
        if (!this.isEnding) this.events.onState(state);
    }

    private isAlone = () => this.people.length < 2;

    /** Asks the server. Without an answer, or with one that says no, the board is joined again. */
    private ask<Answer>(event: string, data: object, onAnswer: (answer: Answer) => void) {
        const { round } = this;
        const isStale = () => this.isOver || round !== this.round;
        const timer = setTimeout(() => {
            if (!isStale() && this.socket.connected) this.join();
        }, ANSWER_MS);
        this.socket.emit(event, data, (answer: Answer) => {
            clearTimeout(timer);
            if (!isStale()) onAnswer(answer);
        });
    }

    private forgetOnWay() {
        this.round += 1;
        this.onWay.clear();
        this.unanswered.clear();
    }

    private join = () => {
        this.forgetOnWay();
        this.early = [];
        this.people = [];
        if (this.state === "live") this.setState("opening");
        const { round } = this;

        this.ask<JoinAnswer>("board:join", { boardId: this.boardId }, async (answer) => {
            if (answer.error) return this.close("not-found");
            const elements = await unpack(answer.scene);
            // The connection was lost again meanwhile.
            if (this.isOver || round !== this.round) return;

            this.known = new Map(elements.map((element) => [element.id, asKnown(element)]));
            // Someone who came or left while the board was loading is newer than the answer.
            if (this.people.length === 0) this.people = answer.people;
            const early = this.early ?? [];
            this.early = null;
            this.setState("live");
            if (!this.isEnding) {
                this.events.onPeople(this.people);
                this.events.onFiles(answer.files);
            }
            this.canvas.show(elements);
            this.take(early, false);
            this.send();
        });
    };

    private onDisconnect = () => {
        this.forgetOnWay();
        this.people = [];
        this.setState("offline");
        if (this.isEnding && !this.hasUnsent()) this.end();
    };

    private isMine = ({ boardId }: { boardId: string }) => boardId === this.boardId;

    private onChanged = (data: { boardId: string; changes: BoardChange[] }) => {
        if (!this.isMine(data)) return;
        if (this.early) this.early.push(...data.changes);
        else if (this.state === "live") this.take(data.changes);
    };

    /** What someone else changed */
    private take(changes: BoardChange[], isLive = true) {
        const changed: BoardElement[] = [];
        for (const change of changes) {
            const known = this.known.get(change.id);
            const { version = 0, versionNonce = known?.versionNonce ?? 0 } = change.set;
            // It came with the board already.
            if (known && !isNewer({ id: change.id, isDeleted: false, version: version || known.version, versionNonce }, known)) continue;

            const element = applyChange(known, change);
            // Something was missed on the way here, so the whole board is loaded again.
            if (!element) return this.join();
            this.known.set(change.id, element);
            // The server had this first, so it won't take what is on its way from here.
            this.onWay.delete(change.id);
            changed.push(element);
        }
        if (changed.length > 0) this.canvas.show(changed, isLive);
    }

    private onPeople = (data: { boardId: string; people: PersonOnBoard[] }) => {
        // The chat hears this too, so it also arrives before the board was asked for.
        if (!this.isMine(data) || (this.state !== "live" && !this.early)) return;
        this.people = data.people;
        if (this.early) return;
        if (!this.isEnding) this.events.onPeople(data.people);
        // Someone came, so what waits doesn't have to wait as long any more.
        if (!this.timer) return;
        clearTimeout(this.timer);
        this.timer = undefined;
        this.changed();
    };

    private onPointer = (data: BoardPointer & { boardId: string }) => {
        if (this.isMine(data) && !this.isEnding) this.events.onPointer(data);
    };

    private onFile = (data: { boardId: string; file: BoardFile }) => {
        if (this.isMine(data) && !this.isEnding) this.events.onFiles([data.file]);
    };

    private onClosed = (data: { boardId: string; reason: "deleted" | "not-found" }) => {
        if (this.isMine(data)) this.close(data.reason);
    };

    private close(reason: "deleted" | "not-found") {
        const wasEnding = this.isEnding;
        this.end();
        if (!wasEnding) this.events.onClosed(reason);
    }

    /** This message wasn't taken, and so the ones that were made from it won't be either. */
    private startAgain(id: string, number: number) {
        const onWay = this.onWay.get(id);
        if (onWay && onWay.first <= number) this.onWay.delete(id);
    }

    /** What is newer on the canvas than on the server, up to the size of one message. */
    private collect() {
        const changes: BoardChange[] = [];
        const sent = new Map<string, BoardElement>();
        let size = 0;
        for (const element of this.canvas.read()) {
            const known = this.onWay.get(element.id)?.element ?? this.known.get(element.id);
            if (!isNewer(element, known) || this.refused.get(element.id) === versionOf(element)) continue;
            // Nobody else has seen it.
            if (!known && (element.isDeleted || isTiny(element))) continue;

            const change = makeChange(element, known);
            size += JSON.stringify(change).length;
            if (changes.length > 0 && size > MAX_MESSAGE) break;
            changes.push(change);
            // Excalidraw goes on changing the same object.
            sent.set(element.id, asKnown(element));
        }
        return { changes, sent, size };
    }

    /** Opening a file in Excalidraw takes everything else off the canvas. What the others drew comes back. */
    private restoreMissing() {
        const here = new Set(this.canvas.read().map(({ id }) => id));
        const missing = [...this.known.values()].filter((element) => {
            if (element.isDeleted || here.has(element.id) || this.refused.get(element.id) === versionOf(element)) return false;
            // Only once. If Excalidraw can't show it, it is left alone.
            this.refused.set(element.id, versionOf(element));
            return true;
        });
        if (missing.length > 0) this.canvas.show(missing);
    }

    // Doesn't wait for the answer to the message before, because that takes as long as the way there and back.
    // The server takes messages in the order in which they were sent.
    private send = () => {
        clearTimeout(this.timer);
        this.timer = undefined;
        if (this.state !== "live" || this.isOver) return;
        // The next answer comes back here.
        const length = [...this.unanswered.values()].reduce((sum, size) => sum + size, 0);
        if (this.unanswered.size >= MAX_ON_WAY || length > MAX_MESSAGE) return;
        if (!this.isEnding) this.restoreMissing();

        const { changes, sent, size } = this.collect();
        if (changes.length === 0) {
            if (this.isEnding && this.uploads === 0 && this.unanswered.size === 0) this.end();
            return;
        }
        const number = (this.messages += 1);
        this.unanswered.set(number, size);
        for (const [id, element] of sent) this.onWay.set(id, { element, first: this.onWay.get(id)?.first ?? number, last: number });
        this.lastSent = Date.now();
        this.ask<ChangeAnswer>("board:change", { boardId: this.boardId, changes }, (answer) => {
            this.unanswered.delete(number);
            // The server started again, for example.
            if (answer.error) return this.join();

            const isRefused = new Set(answer.refused);
            for (const [id, element] of sent) {
                if (isRefused.has(id)) {
                    this.refused.set(id, versionOf(element));
                    this.startAgain(id, number);
                } else {
                    this.known.set(id, element);
                    if (this.onWay.get(id)?.last === number) this.onWay.delete(id);
                }
            }
            const newer: BoardElement[] = [];
            for (const element of answer.conflicts) {
                this.startAgain(element.id, number);
                if (element.version === undefined) this.known.delete(element.id);
                else {
                    this.known.set(element.id, asKnown(element));
                    newer.push(element);
                }
            }
            if (newer.length > 0) this.canvas.show(newer);
            if (answer.isFull && !this.isEnding) this.events.onFull();
            if (this.isEnding) this.send();
            else this.changed();
        });
    };
}
