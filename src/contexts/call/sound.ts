import type { SoundAccess } from "../../types/call";

/** Someone else in the call, as far as the sound knows them. */
export interface PersonInCall {
    id: string;
    isMuted: boolean;
    isSpeaking: boolean;
}

export interface SoundEvents {
    /** After every change. `people` are the others who are connected now. */
    onChange: (now: { isConnected: boolean; people: PersonInCall[]; amISpeaking: boolean }) => void;
    /** It is over and won't come back by itself. `wasClosed` when the server closed it, as after hanging up. */
    onLost: (message: string, wasClosed?: boolean) => void;
    /** The browser plays nothing until the person presses something. */
    onBlocked: (isBlocked: boolean) => void;
}

/**
 * What carries the sound of a call: LiveKit (liveKitSound.ts), or the two browsers directly
 * (directSound.ts). The rest of the app only knows this. For another service, add its file
 * and choose it in joinSound. The server has the other half in services/call/.
 */
export interface CallSound {
    setMuted: (isMuted: boolean) => void;
    /** The one that is in use now. It can change during a call, for example to a headset. */
    microphone: () => MediaStreamTrack | undefined;
    /** Tries to play again, right after the person pressed something. */
    play: () => void;
    close: () => void;
}

/** An error whose message is for the person in the call. */
export class CallProblem extends Error {}

/** Joins over the service that the server chose. Its code is only loaded for a call. */
export const joinSound = async (access: SoundAccess, microphone: MediaStream, events: SoundEvents): Promise<CallSound> => {
    if (access.provider !== "livekit") throw new CallProblem("Please reload the page to use calls.");
    const { joinLiveKit } = await import("./liveKitSound");
    return joinLiveKit(access, microphone, events);
};
