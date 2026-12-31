import type { BoardElement } from "../../types/board";

// What others do arrives in steps, about 20 times a second. These parts move it from one step to the next, so
// that it looks like one movement.

const STEP_MS = 60;
const PAUSE_MS = 400;
/** Moving on for a little longer than a step usually takes bridges one that comes late. */
const SPARE = 1.25;
/** A screen that needs longer than this for one picture gets every other one. */
const SLOW_FRAME_MS = 25;
const MAX_CORNERS = 50;

/** How long to move after each step: about as long as until the next one. */
export class Pace {
    private last = -Infinity;
    private usual = STEP_MS;

    next(now: number) {
        const gap = now - this.last;
        this.last = now;
        // After a pause, nothing is known about the next one.
        if (gap < PAUSE_MS) this.usual += (gap - this.usual) * 0.2;
        return Math.min(Math.max(this.usual * SPARE, 40), 300);
    }
}

type Point = readonly [number, number];
const MOVING = ["x", "y", "width", "height", "angle"] as const;

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const mixPoint = (from: Point, to: Point, share: number): Point => [mix(from[0], to[0], share), mix(from[1], to[1], share)];
const pointsOf = ({ points }: BoardElement) => (Array.isArray(points) ? (points as Point[]) : undefined);
const isAt = (a: Point | undefined, b: Point | undefined) => a?.[0] === b?.[0] && a?.[1] === b?.[1];

interface Movement {
    from: BoardElement;
    target: BoardElement;
    start: number;
    length: number;
    /** For a line that gets longer: how much of the target could be seen at the start, in points. */
    drawn?: number;
    /** Whether its corners move too, as those of an arrow whose end is pulled. */
    hasOtherCorners?: boolean;
}

/** How far the line is drawn by now. The last part can be half a point. */
const drawnAt = ({ target, drawn }: Movement, share: number) => drawn && mix(drawn, pointsOf(target)?.length ?? 0, share);

const between = (movement: Movement, share: number, left: number): BoardElement => {
    const { from, target } = movement;
    // Excalidraw tells by these numbers whether it has seen something, so every step needs its own. Between
    // equal versions the lower one counts, so each step wins over the one before, and the target over all.
    const element: BoardElement = { ...target, versionNonce: target.versionNonce + 1 + Math.ceil(left) };
    for (const field of MOVING) {
        const [before, after] = [from[field], target[field]];
        if (typeof before !== "number" || typeof after !== "number") continue;
        // Past the full turn, the way between the two angles is the wrong way round.
        element[field] = field === "angle" && Math.abs(after - before) > Math.PI ? after : mix(before, after, share);
    }

    const points = pointsOf(target);
    const drawn = drawnAt(movement, share);
    if (points && drawn) {
        const whole = Math.floor(drawn);
        element.points = points.slice(0, whole);
        if (whole < points.length) (element.points as Point[]).push(mixPoint(points[whole - 1], points[whole], drawn - whole));
        if (Array.isArray(target.pressures)) element.pressures = target.pressures.slice(0, whole + 1);
    } else if (points && movement.hasOtherCorners) {
        const before = pointsOf(from) ?? points;
        element.points = points.map((point, index) => mixPoint(before[index], point, share));
    }
    return element;
};

interface MotionScreen {
    read: (id: string) => BoardElement | undefined;
    show: (elements: BoardElement[]) => void;
}

/** Moves what others change on the board. */
export class BoardMotion {
    private readonly screen: MotionScreen;
    private readonly movements = new Map<string, Movement>();
    private readonly paces = new Map<string, Pace>();
    private frame: number | undefined;
    private lastFrame = 0;
    private isSkipping = false;

    constructor(screen: MotionScreen) {
        this.screen = screen;
    }

    /** Goes to how these are now. What can't be moved there, such as a text, changes at once. */
    move(targets: BoardElement[]) {
        const now = performance.now();
        const movements = targets.map((target) => this.plan(target, now));
        // A shape and the text in it stay together.
        const length = Math.max(0, ...movements.map((movement) => movement?.length ?? 0));
        const atOnce: BoardElement[] = [];
        targets.forEach((target, index) => {
            const movement = movements[index];
            if (movement) this.movements.set(target.id, { ...movement, length });
            else {
                this.movements.delete(target.id);
                atOnce.push(target);
            }
        });
        if (atOnce.length > 0) this.screen.show(atOnce);
        if (this.movements.size > 0 && this.frame === undefined) this.nextFrame();
    }

    /** Forgets where these were going, because something else decides that now. */
    forget(ids: string[]) {
        ids.forEach((id) => this.movements.delete(id));
    }

    /** Puts everything where it is going, for example before this person touches it. */
    finish() {
        const targets = [...this.movements.values()].map(({ target }) => target);
        this.stop();
        if (targets.length > 0) this.screen.show(targets);
    }

    stop() {
        this.movements.clear();
        if (this.frame !== undefined) cancelAnimationFrame(this.frame);
        this.frame = undefined;
    }

    private plan(target: BoardElement, now: number): Movement | undefined {
        const from = this.screen.read(target.id);
        const pace = this.paces.get(target.id) ?? new Pace();
        this.paces.set(target.id, pace);
        const length = pace.next(now);
        // Nobody sees it, and there are no frames then.
        if (document.hidden || !from || from.isDeleted || target.isDeleted || from.type !== target.type) return undefined;
        if (from.text !== target.text) return undefined;

        const movement: Movement = { from, target, start: now, length };
        const [before, after] = [pointsOf(from), pointsOf(target)];
        if (!before || !after) return before === after ? movement : undefined;

        if (target.type === "freedraw") {
            // What was on the way to the screen goes on from where it is.
            const running = this.movements.get(target.id);
            const line = (running && pointsOf(running.target)) ?? before;
            const drawn = (running && drawnAt(running, this.shareOf(running, now))) || line.length;
            const seen = Math.floor(drawn);
            if (after.length > seen && isAt(line[seen - 1], after[seen - 1]) && isAt(line[0], after[0])) return { ...movement, drawn };
        }
        if (before.length !== after.length) return undefined;
        if (before.every((point, index) => isAt(point, after[index]))) return movement;
        return after.length <= MAX_CORNERS ? { ...movement, hasOtherCorners: true } : undefined;
    }

    private shareOf = ({ start, length }: Movement, now: number) => Math.min(1, Math.max(0, (now - start) / length));

    private nextFrame() {
        this.frame = requestAnimationFrame(() => this.draw());
    }

    private draw() {
        const now = performance.now();
        const isSlow = now - this.lastFrame > SLOW_FRAME_MS && now - this.lastFrame < PAUSE_MS;
        this.lastFrame = now;
        this.isSkipping = isSlow && !this.isSkipping;
        if (!this.isSkipping) {
            const elements: BoardElement[] = [];
            for (const [id, movement] of this.movements) {
                const share = this.shareOf(movement, now);
                if (share < 1) elements.push(between(movement, share, movement.start + movement.length - now));
                else {
                    elements.push(movement.target);
                    this.movements.delete(id);
                }
            }
            this.screen.show(elements);
        }
        this.frame = undefined;
        if (this.movements.size > 0) this.nextFrame();
    }
}
