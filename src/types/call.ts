import type { MessageTask } from "../constant/messages";
import type { BaseUserInfo } from "../constant/types";

/** What the server gives for joining a call over the service that carries its sound. */
export interface SoundAccess {
    provider: string;
    url: string;
    token: string;
}

/** The call that runs in a group now. */
export interface GroupCall {
    callId: string;
    roomId: string;
    startedBy: string;
    startedAt: string;
    /** Ids of the people in it. */
    people: string[];
}

/** Whether notes are taken of the running call, as the server tells everyone in it. */
export interface NotesState {
    callId: string;
    state: "off" | "asking" | "on";
    /** Ids of the people who didn't answer yet. */
    waitingFor: string[];
    askedBy?: string;
    /** Notes were on before. While asking, they wait for someone who joined. */
    hasStarted: boolean;
    /** Why they just went off. */
    reason?: "declined" | "no-answer" | "stopped" | "limit";
    /** Who stopped them. */
    by?: string;
}

/** A task that came up in a call. */
export interface CallSuggestion {
    _id: string;
    name: string;
    details?: string;
    /** Null when nobody was named, or the person is gone. */
    assignee: BaseUserInfo | null;
    /** A day, such as "2027-01-05" */
    dueDate: string | null;
    isSkipped: boolean;
    /** The task that was made from it. */
    task: MessageTask | null;
}

/** What came out of a call in which everyone agreed to notes. */
export interface CallNotes {
    _id: string;
    state: "writing" | "ready" | "empty" | "failed";
    summary?: string;
    points: string[];
    suggestions: CallSuggestion[];
    /** How many pieces of speech couldn't be written down. */
    gaps: number;
    /** This person was in the call, so they may read everything that was said. */
    wasIn: boolean;
}

/** Something that someone said in a call. */
export interface SpokenLine {
    user?: BaseUserInfo | null;
    /** Seconds since the notes began */
    at: number;
    text: string;
}
