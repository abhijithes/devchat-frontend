import type { CallNotes } from "../types/call";
import type { BaseUserInfo } from "./types";

export interface MessageFile {
    public_id?: string;
    originalName?: string;
    url: string;
    type?: "image" | "document" | "audio";
    duration?: number;
    waveform?: number[];
}

export interface MessageTask {
    id: string | null;
}

/** The message that another one answers, as it is now. */
export interface MessageQuote {
    _id: string;
    /** Then there is nothing else. */
    isDeleted?: boolean;
    senderId?: BaseUserInfo | null;
    /** Only the beginning. */
    text?: string;
    messageType?: Message["messageType"];
    /** Only the first one. */
    files?: MessageFile[];
}

/** Each person has one per message. */
export interface Reaction {
    /** Missing when the account was deleted by hand. */
    user?: BaseUserInfo | null;
    emoji: string;
}

export interface Message {
    _id: string;
    roomId: string; // Chat ID
    /** Missing on old messages of people whose account was deleted by hand. */
    senderId?: BaseUserInfo | null;
    text?: string;
    files?: MessageFile[];
    readby?: string[];
    isEdited?: boolean;
    messageType: "text" | "code" | "voice";
    /** It came from another chat. Its writer isn't known here. */
    isForwarded?: boolean;
    /** It was made into a task. The id is null for someone who isn't in the task's project. */
    task?: MessageTask | null;
    replyTo?: MessageQuote | null;
    /** People the text names, as the name is written there. */
    mentions?: { user: string; name: string }[];
    /** A group admin wrote "@everyone". */
    mentionsEveryone?: boolean;
    /** In the order they were given. */
    reactions?: Reaction[];
    /** The app's own name for a message until it is saved. */
    clientId?: string;
    /** Only while the server doesn't have the message. */
    state?: "sending" | "failed";
    failure?: string;
    createdAt: Date | string;
    updatedAt?: Date | string;
}

export type CallLogStatus =
    | "connected"
    | "missed"
    | "declined"
    | "cancelled"
    | "ended-while-connecting"
    | "error";

export type CallLogDirection = "outgoing" | "incoming";

/** Someone in a call. Only the id when the server didn't look the person up. */
type CallPerson = (Partial<BaseUserInfo> & { _id: string }) | string;

export interface CallRecord {
    _id?: string;
    roomId: string;
    callId: string;
    kind: "audio" | "video";
    /** In a group, whoever started it. */
    callerId: CallPerson;
    /** Missing for the call of a group. */
    peerId?: CallPerson;
    isGroup?: boolean;
    /** Ids of everyone who was in a group's call. */
    people?: string[];
    direction: CallLogDirection;
    status: CallLogStatus;
    durationSec?: number;
    startedAt: string | Date;
    endedAt: string | Date;
    endedBy: "self" | "peer" | "timeout" | "system";
    /** Only when everyone in the call agreed to them. */
    notes?: CallNotes;
    createdAt?: string | Date;
    updatedAt?: string | Date;
}
