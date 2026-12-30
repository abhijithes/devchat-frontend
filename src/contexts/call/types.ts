import type { CallRecord } from "../../constant/messages";
import type { BaseUserInfo } from "../../constant/types";
import type { CallSound, PersonInCall } from "./sound";

export type CallState = "idle" | "calling" | "ringing" | "connecting" | "active" | "ended";

export type CallKind = CallRecord["kind"];

/** The other person. An invite only carries the id, so the rest is there when the chat list has them. */
export type CallPeer = Partial<BaseUserInfo> & { _id: string };

/** A running call, from the first ring until this person is out of it. */
export interface Call {
    /** For a group, it comes from the server when joining. */
    id: string;
    roomId: string;
    /** The other person, or who started the call of a group. */
    peer: CallPeer | null;
    /** The name of the group, for the call of a group. */
    group?: string;
    kind: CallKind;
    isIncoming: boolean;
    startedAt: Date;
    /** Missing until this person can hear someone, or is in the call of a group. */
    connectedAt?: Date;
    /** The server knows that this tab has it. */
    isPlaced?: boolean;
    isMuted?: boolean;
    isReconnecting?: boolean;
    microphone?: MediaStream;
    sound?: CallSound;
}

/** What the call screen shows. It stays for a moment after the call, to say how it ended. */
export interface CallView {
    state: CallState;
    roomId: string | null;
    peer: CallPeer | null;
    /** The name of the group, for the call of a group. */
    group: string | null;
    isIncoming: boolean;
    connectedAt: Date | null;
    /** The others in the call. */
    people: PersonInCall[];
    amISpeaking: boolean;
    isMuted: boolean;
    /** The connection was lost for a moment, and the call waits for it to come back. */
    isReconnecting: boolean;
    /** The browser waits for a press before it plays anything. */
    isSoundBlocked: boolean;
    /** How it ended. */
    message: string | null;
}

/** How a call ended, for the call history. */
export type CallOutcome = Pick<CallRecord, "status" | "endedBy">;

export type SavedCall = Pick<CallRecord, "roomId" | "callId">;

/** What the server sends about calls. */
export interface CallInvite {
    from?: string;
    roomId?: string;
    callId?: string;
    kind?: string;
}
export interface CallSignal {
    callId?: string;
}
export interface SdpSignal extends CallSignal {
    sdp?: RTCSessionDescriptionInit;
}
export interface IceSignal extends CallSignal {
    /** null marks the last one. */
    candidate?: RTCIceCandidateInit | null;
}
