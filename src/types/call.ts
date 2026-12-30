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
