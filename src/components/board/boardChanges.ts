import type { BoardChange, BoardElement } from "../../types/board";

// Only what changed about an element travels, because someone may draw over a slow connection. The server
// has the other half in services/board/elements.js, with the same rules.

type Point = readonly [number, number];
const GROWING = ["points", "pressures"] as const;

/** Which of two versions of an element counts. Excalidraw decides it in the same way. */
export const isNewer = (element: BoardElement, other: BoardElement | undefined) =>
    !other ||
    element.version > other.version ||
    (element.version === other.version && element.versionNonce < other.versionNonce);

/** Of something deleted, only the note stays that it is gone. Undoing sends it whole again. */
export const asKnown = (element: BoardElement): BoardElement => {
    const { id, version, versionNonce, isDeleted } = element;
    return isDeleted ? { id, version, versionNonce, isDeleted } : { ...element };
};

const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;
const isPoint = (value: unknown): value is Point => Array.isArray(value) && value.length === 2 && typeof value[0] === "number";

// A hundredth of a pixel is enough, and makes a line a third as long.
const short = (field: string, value: unknown): unknown => {
    if (field === "points") return (value as Point[]).map(([x, y]) => [round(x, 2), round(y, 2)]);
    if (field === "pressures") return (value as number[]).map((pressure) => round(pressure, 3));
    if (["x", "y", "width", "height"].includes(field) && typeof value === "number") return round(value, 2);
    return value;
};

const isSame = (a: unknown, b: unknown): boolean =>
    a === b || (isPoint(a) && isPoint(b) ? a[0] === b[0] && a[1] === b[1] : JSON.stringify(a) === JSON.stringify(b));

const startsWith = (list: unknown, start: unknown): list is unknown[] =>
    Array.isArray(list) && Array.isArray(start) && list.length >= start.length && start.every((item, index) => isSame(item, list[index]));

/** What has to be sent, so that someone who has `known` gets `element`. */
export const makeChange = (element: BoardElement, known: BoardElement | undefined): BoardChange => {
    const { id, ...fields } = asKnown(element);
    const set: BoardChange["set"] = {};
    const add: NonNullable<BoardChange["add"]> = {};

    for (const [field, value] of Object.entries(fields)) {
        const before = known?.[field];
        if (value === undefined || value === before) continue;
        const growing = GROWING.find((name) => name === field);
        if (growing && startsWith(value, before)) {
            const { length } = before as unknown[];
            if (value.length > length) add[growing] = [length, short(field, value.slice(length)) as unknown[]];
        } else if (!known || !isSame(value, before)) {
            set[field] = short(field, value);
        }
    }
    return {
        id,
        ...(known && { base: [known.version, known.versionNonce] as [number, number] }),
        set,
        ...(Object.keys(add).length > 0 && { add }),
    };
};

/** Puts a change on what is known. Undefined when it was made from another version. */
export const applyChange = (known: BoardElement | undefined, { id, base, set, add }: BoardChange): BoardElement | undefined => {
    if (!base) return asKnown({ ...set, id } as BoardElement);
    if (known?.version !== base[0] || known.versionNonce !== base[1]) return undefined;

    const element: BoardElement = { ...known, ...set };
    for (const name of GROWING) {
        const added = add?.[name];
        if (added) element[name] = [...((known[name] as unknown[] | undefined) ?? []).slice(0, added[0]), ...added[1]];
    }
    return asKnown(element);
};

/** Nothing can be seen of it yet, such as in the moment when someone starts a line. */
export const isTiny = ({ points, width, height }: BoardElement) =>
    Array.isArray(points) ? points.length < 2 : width === 0 && height === 0;
