/** A whiteboard of a chat, as in the list. */
export interface Board {
    _id: string;
    roomId: string;
    name: string;
    createdBy?: string;
    updatedAt: string;
    /** Ids of the people who have it open now. */
    people: string[];
}

/** A tab that has the board open. */
export interface PersonOnBoard {
    socketId: string;
    id: string;
}

/** A picture on the board. Elements name it by its id. */
export interface BoardFile {
    id: string;
    url: string;
    mimeType: string;
}

/**
 * Something on the board, such as a line or a text, as Excalidraw makes it. Only the fields that syncing
 * needs are named here.
 */
export interface BoardElement {
    id: string;
    version: number;
    versionNonce: number;
    isDeleted: boolean;
    [field: string]: unknown;
}

/** From which point on, and the points. */
type Added = [from: number, more: unknown[]];

/** What changed about one element. */
export interface BoardChange {
    id: string;
    /** The version and versionNonce it was made from. Without it, `set` is the whole element. */
    base?: [version: number, versionNonce: number];
    set: Partial<BoardElement>;
    /** For a line that got longer. */
    add?: { points?: Added; pressures?: Added };
}

/** Where someone else points. */
export interface BoardPointer {
    socketId: string;
    x: number;
    y: number;
    tool: "pointer" | "laser";
    button: "up" | "down";
}
