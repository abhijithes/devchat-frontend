import type { CallKind } from "./types";

export const requestMicrophone = async (kind: CallKind): Promise<MediaStream> => {
    if (!navigator.mediaDevices?.getUserMedia) {
        throw new DOMException("getUserMedia is not available", "NotSupportedError");
    }
    // Video is just extra tracks on the same connection.
    return navigator.mediaDevices.getUserMedia({ audio: true, video: kind === "video" });
};

export const stopStream = (stream?: MediaStream) => stream?.getTracks().forEach((track) => track.stop());

export const describeMicrophoneError = (err: unknown): string => {
    switch ((err as { name?: string } | null)?.name) {
        case "NotAllowedError":
        case "PermissionDeniedError":
            return "Microphone access was blocked. Allow microphone permission in your browser and try again.";
        case "NotFoundError":
        case "DevicesNotFoundError":
            return "No microphone was found. Connect a microphone and try again.";
        case "NotReadableError":
        case "TrackStartError":
            return "Your microphone is already in use by another app. Close it and try again.";
        case "NotSupportedError":
            return "Calls are not supported in this browser or on an insecure connection.";
        default:
            return "Could not access your microphone. Please try again.";
    }
};
