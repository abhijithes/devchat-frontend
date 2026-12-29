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
    /** It was made into a task. The id is null for someone who isn't in the task's project. */
    task?: MessageTask | null;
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
    callerId: CallPerson;
    peerId: CallPerson;
    direction: CallLogDirection;
    status: CallLogStatus;
    durationSec?: number;
    startedAt: string | Date;
    endedAt: string | Date;
    endedBy: "self" | "peer" | "timeout" | "system";
    createdAt?: string | Date;
    updatedAt?: string | Date;
}
