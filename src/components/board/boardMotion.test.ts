import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardElement } from "../../types/board";
import { BoardMotion, Pace } from "./boardMotion";
import { isNewer } from "./boardChanges";

const element = (more: Partial<BoardElement> = {}): BoardElement => ({
    id: "a", type: "rectangle", x: 0, y: 0, width: 10, height: 10, angle: 0, version: 1, versionNonce: 500, isDeleted: false, ...more,
});
const line = (points: number[][], more: Partial<BoardElement> = {}) => element({ type: "freedraw", points, pressures: points.map(() => 0.5), ...more });

describe("how fast others are followed", () => {
    it("is about as long as one step takes, and a little more", () => {
        const pace = new Pace();
        expect(pace.next(1000)).toBe(75);
        for (let step = 1; step <= 40; step += 1) pace.next(1000 + step * 100);
        expect(pace.next(5100)).toBeCloseTo(125, 0);
        // A break says nothing about the next step.
        expect(pace.next(60_000)).toBeCloseTo(125, 0);
        for (let step = 1; step <= 40; step += 1) pace.next(60_000 + step);
        expect(pace.next(60_041)).toBe(40);
    });
});

describe("what others do on the board", () => {
    let shown: Map<string, BoardElement>;
    let steps: BoardElement[];
    let motion: BoardMotion;

    beforeEach(() => {
        vi.useFakeTimers();
        shown = new Map();
        steps = [];
        motion = new BoardMotion({
            read: (id) => shown.get(id),
            // As Excalidraw takes them
            show: (elements) =>
                elements.forEach((next) => {
                    const mine = shown.get(next.id);
                    if (mine && isNewer(mine, next)) return;
                    shown.set(next.id, next);
                    steps.push(next);
                }),
        });
    });
    afterEach(() => vi.useRealTimers());

    it("moves in many small steps, and ends exactly there", () => {
        shown.set("a", element());
        const target = element({ x: 100, version: 2, versionNonce: 7 });
        motion.move([target]);
        expect(steps).toEqual([]);
        vi.advanceTimersByTime(200);
        expect(steps.length).toBeGreaterThanOrEqual(4);
        const places = steps.map(({ x }) => Number(x));
        expect(places).toEqual([...places].sort((a, b) => a - b));
        expect(steps.at(-1)).toBe(target);
        // Each one is new for Excalidraw, but none for the server.
        expect(new Set(steps.map(({ versionNonce }) => versionNonce)).size).toBe(steps.length);
        steps.forEach((step) => expect(isNewer(step, target)).toBe(false));
        steps.length = 0;
        vi.advanceTimersByTime(200);
        expect(steps).toEqual([]);
    });

    it("draws a line further without going back, also when the next part comes early", () => {
        shown.set("a", line([[0, 0], [1, 0]]));
        motion.move([line([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], { version: 2 })]);
        vi.advanceTimersByTime(40);
        motion.move([line([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0]], { version: 3 })]);
        vi.advanceTimersByTime(300);
        const ends = steps.map(({ points }) => (points as number[][]).at(-1)?.[0] ?? 0);
        expect(ends).toEqual([...ends].sort((a, b) => a - b));
        expect(ends.length).toBeGreaterThanOrEqual(5);
        expect(ends.some((end) => !Number.isInteger(end))).toBe(true);
        steps.forEach(({ points, pressures }) => expect(pressures).toHaveLength((points as number[][]).length));
        expect(ends.at(-1)).toBe(6);
    });

    it("moves a long line as a whole, and the end of an arrow", () => {
        const points = Array.from({ length: 200 }, (_, index) => [index, index]);
        shown.set("a", line(points));
        shown.set("b", element({ id: "b", type: "arrow", points: [[0, 0], [10, 10]] }));
        motion.move([line(points, { x: 50, version: 2 }), element({ id: "b", type: "arrow", points: [[0, 0], [20, 10]], version: 2 })]);
        vi.advanceTimersByTime(35);
        expect(Number(shown.get("a")?.x)).toBeGreaterThan(0);
        expect(Number(shown.get("a")?.x)).toBeLessThan(50);
        expect(shown.get("a")?.points).toHaveLength(200);
        const [, [end]] = shown.get("b")?.points as number[][];
        expect(end).toBeGreaterThan(10);
        expect(end).toBeLessThan(20);
    });

    it("changes at once what can't be moved", () => {
        shown.set("a", element({ type: "text", text: "Pla" }));
        shown.set("gone", element({ id: "gone" }));
        const now = [
            element({ type: "text", text: "Plan", version: 2 }),
            element({ id: "gone", isDeleted: true, version: 2 }),
            element({ id: "new" }),
        ];
        motion.move(now);
        expect(steps).toEqual(now);
    });

    it("is there at once when this person takes hold of it, and stops for what counts more", () => {
        shown.set("a", element());
        motion.move([element({ x: 100, version: 2 })]);
        motion.finish();
        expect(shown.get("a")?.x).toBe(100);

        motion.move([element({ x: 200, version: 3 })]);
        motion.forget(["a"]);
        shown.set("a", element({ x: 5, version: 4 }));
        vi.advanceTimersByTime(300);
        expect(shown.get("a")?.x).toBe(5);
    });
});
