import type { CallSound, SoundEvents } from "./sound";

interface DirectSoundOptions {
    /** The one on the other side. */
    peerId: string;
    iceServers: RTCIceServer[];
    microphone: MediaStream;
    events: SoundEvents;
    /** null marks the last one. */
    onCandidate: (candidate: RTCIceCandidateInit | null) => void;
    /**
     * Only for the side that called: sends an offer. It goes out at the start, and again
     * whenever the way between the two was lost, for example after changing from Wi-Fi to
     * mobile data. If both sides did this, their offers could cross.
     */
    sendOffer?: (offer: RTCSessionDescriptionInit | null) => void;
}

// A lost way often comes back by itself.
const RESTART_AFTER_MS = 2_000;

/** The direct connection between the two browsers of a call. Not every network allows it. */
export class DirectSound implements CallSound {
    private readonly pc: RTCPeerConnection;
    private readonly options: DirectSoundOptions;
    private readonly speaker = document.createElement("audio");
    private hasRemoteDescription = false;
    /** Candidates that arrived before the other side's description. */
    private waiting: RTCIceCandidateInit[] = [];
    /** Only for tracks that come without a stream of their own. */
    private looseTracks?: MediaStream;
    private restartTimer?: ReturnType<typeof setTimeout>;

    constructor(options: DirectSoundOptions) {
        this.options = options;
        const { iceServers, microphone, onCandidate } = options;

        this.speaker.autoplay = true;
        this.speaker.hidden = true;
        document.body.append(this.speaker);

        this.pc = new RTCPeerConnection({ iceServers });
        microphone.getTracks().forEach((track) => this.pc.addTrack(track, microphone));
        this.pc.onicecandidate = ({ candidate }) => onCandidate(candidate ? candidate.toJSON() : null);
        this.pc.ontrack = ({ streams, track }) => {
            if (!streams[0]) {
                this.looseTracks ??= new MediaStream();
                this.looseTracks.addTrack(track);
            }
            this.speaker.srcObject = streams[0] ?? this.looseTracks ?? null;
            this.play();
        };
        this.pc.onconnectionstatechange = () => this.report();
    }

    private report() {
        const { events, peerId } = this.options;
        const state = this.pc.connectionState;
        const isConnected = state === "connected";

        clearTimeout(this.restartTimer);
        if (state === "failed") this.offer(true);
        if (state === "disconnected") this.restartTimer = setTimeout(() => this.offer(true), RESTART_AFTER_MS);

        // Two browsers don't tell each other who is muted or speaking.
        const people = isConnected ? [{ id: peerId, isMuted: false, isSpeaking: false }] : [];
        events.onChange({ isConnected, people, amISpeaking: false });
    }

    /** Throws only for the first offer. Later ones are another try. */
    async offer(isRestart = false) {
        const { sendOffer } = this.options;
        if (!sendOffer) return;
        try {
            await this.pc.setLocalDescription(await this.pc.createOffer({ iceRestart: isRestart }));
            sendOffer(this.pc.localDescription);
        } catch (err) {
            if (!isRestart) throw err;
            console.warn("Could not look for a new way to the other side", err);
        }
    }

    async answer(offer: RTCSessionDescriptionInit) {
        await this.setRemoteDescription(offer);
        await this.pc.setLocalDescription(await this.pc.createAnswer());
        return this.pc.localDescription;
    }

    async setRemoteDescription(description: RTCSessionDescriptionInit) {
        await this.pc.setRemoteDescription(new RTCSessionDescription(description));
        this.hasRemoteDescription = true;

        const waiting = this.waiting;
        this.waiting = [];
        for (const candidate of waiting) await this.addCandidate(candidate);
    }

    async addCandidate(candidate: RTCIceCandidateInit) {
        if (!this.hasRemoteDescription) {
            this.waiting.push(candidate);
            return;
        }
        try {
            await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
            console.warn("Failed to add remote ICE candidate", err);
        }
    }

    setMuted(isMuted: boolean) {
        this.options.microphone.getAudioTracks().forEach((track) => (track.enabled = !isMuted));
    }

    microphone() {
        return this.options.microphone.getAudioTracks()[0];
    }

    play() {
        this.speaker.play().then(
            () => this.options.events.onBlocked(false),
            (err: unknown) => {
                if (err instanceof DOMException && err.name === "NotAllowedError") this.options.events.onBlocked(true);
            },
        );
    }

    close() {
        clearTimeout(this.restartTimer);
        this.pc.onicecandidate = null;
        this.pc.ontrack = null;
        this.pc.onconnectionstatechange = null;
        this.pc.close();
        this.speaker.srcObject = null;
        this.speaker.remove();
    }
}
