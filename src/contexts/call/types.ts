import type { CallRecord } from "../../constant/messages";
import type { BaseUserInfo } from "../../constant/types";
import type { CallConnection } from "./connection";

export type CallState = "idle" | "calling" | "ringing" | "connecting" | "active" | "ended";

export type CallKind = CallRecord["kind"];

/** The other person. An invite only carries the id, so the rest is there when the chat list has them. */
export type CallPeer = Partial<BaseUserInfo> & { _id: string };

/** A running call, from the first ring until one side hangs up. */
export interface Call {
    id: string;
    roomId: string;
    peer: CallPeer;
    kind: CallKind;
    isIncoming: boolean;
    startedAt: Date;
    /** Missing until both sides can hear each other. */
    connectedAt?: Date;
    microphone?: MediaStream;
    connection?: CallConnection;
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
