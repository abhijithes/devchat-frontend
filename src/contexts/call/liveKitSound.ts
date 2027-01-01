import {
    AudioPresets,
    DisconnectReason,
    LocalAudioTrack,
    Room,
    RoomEvent,
    Track,
    type Participant,
} from "livekit-client";
import type { SoundAccess } from "../../types/call";
import { CallProblem, type CallSound, type PersonInCall, type SoundEvents } from "./sound";

/** The server makes an identity from the person's id and a part for this one connection. */
const personOf = (participant: Participant) => participant.identity.split(":")[0];

const numberIn = (value: unknown, key: string) => {
    const found = typeof value === "object" && value !== null && key in value ? (value as Record<string, unknown>)[key] : undefined;
    return typeof found === "number" ? found : undefined;
};

/** LiveKit stops new connections once the free minutes of a month are used up. */
const describeRefusal = (err: unknown) => {
    const context = typeof err === "object" && err !== null && "context" in err ? err.context : undefined;
    const status = numberIn(err, "status") ?? numberIn(context, "status");
    if (status === 429) return "Calls have used up their free minutes for this month.";
    if (status === 401 || status === 403) return "The call service turned this call away. Its free minutes for this month may be used up.";
    return "Could not connect to the call. Please check your connection and try again.";
};

export const joinLiveKit = async (
    { url, token }: SoundAccess,
    microphone: MediaStream,
    events: SoundEvents,
): Promise<CallSound> => {
    const room = new Room();
    let isConnected = false;
    let hasJoined = false;
    let isClosed = false;

    // Where the sound of the others comes from. iPhones only play what is in the page.
    const speakers = document.createElement("div");
    speakers.hidden = true;
    document.body.append(speakers);

    const report = () => {
        const people = new Map<string, PersonInCall>();
        for (const participant of room.remoteParticipants.values()) {
            const id = personOf(participant);
            people.set(id, { id, isMuted: !participant.isMicrophoneEnabled, isSpeaking: participant.isSpeaking });
        }
        events.onChange({ isConnected, people: [...people.values()], amISpeaking: room.localParticipant.isSpeaking });
    };

    const close = () => {
        if (isClosed) return;
        isClosed = true;
        room.removeAllListeners();
        room.disconnect().catch(() => {});
        speakers.remove();
    };

    room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Audio) speakers.append(track.attach());
        report();
    });
    room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((element) => element.remove());
        report();
    });
    room.on(RoomEvent.ParticipantConnected, report);
    room.on(RoomEvent.ParticipantDisconnected, report);
    room.on(RoomEvent.TrackPublished, report);
    room.on(RoomEvent.TrackUnpublished, report);
    room.on(RoomEvent.TrackMuted, report);
    room.on(RoomEvent.TrackUnmuted, report);
    room.on(RoomEvent.ActiveSpeakersChanged, report);
    room.on(RoomEvent.AudioPlaybackStatusChanged, () => events.onBlocked(!room.canPlaybackAudio));
    room.on(RoomEvent.Reconnecting, () => {
        isConnected = false;
        report();
    });
    room.on(RoomEvent.Reconnected, () => {
        isConnected = true;
        report();
    });
    room.on(RoomEvent.Disconnected, (reason) => {
        // Joining failed, which is told below.
        if (!hasJoined) return;
        const wasClosed = reason === DisconnectReason.ROOM_DELETED || reason === DisconnectReason.PARTICIPANT_REMOVED;
        close();
        events.onLost(wasClosed ? "Call ended." : "Connection lost. The call has ended.", wasClosed);
    });

    // LiveKit gets the microphone that was asked for already, and may ask for it again, for
    // example when a headset is unplugged or another call interrupted this one.
    const track = new LocalAudioTrack(microphone.getAudioTracks()[0], undefined, false);

    try {
        await room.connect(url, token);
        await room.localParticipant.publishTrack(track, {
            source: Track.Source.Microphone,
            // Enough for voices, and lighter for weak connections
            audioPreset: AudioPresets.speech,
        });
    } catch (err) {
        console.error("Could not join the call:", err);
        close();
        track.stop();
        throw new CallProblem(describeRefusal(err));
    }

    isConnected = true;
    hasJoined = true;
    report();

    return {
        setMuted: (isMuted) => {
            (isMuted ? track.mute() : track.unmute()).catch((err) => console.error("Could not change the microphone:", err));
        },
        microphone: () => track.mediaStreamTrack,
        play: () => {
            room.startAudio().catch(() => {});
        },
        close: () => {
            close();
            track.stop();
        },
    };
};
