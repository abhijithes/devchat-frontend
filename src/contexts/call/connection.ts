interface ConnectionEvents {
    /** null marks the last one. */
    onCandidate: (candidate: RTCIceCandidateInit | null) => void;
    onRemoteStream: (stream: MediaStream) => void;
    onStateChange: (state: RTCPeerConnectionState) => void;
}

/** The direct connection between the two browsers of a call. */
export class CallConnection {
    private readonly pc: RTCPeerConnection;
    private hasRemoteDescription = false;
    /** Candidates that arrived before the other side's description. */
    private waiting: RTCIceCandidateInit[] = [];
    /** Only for tracks that come without a stream of their own. */
    private looseTracks?: MediaStream;

    constructor(iceServers: RTCIceServer[], microphone: MediaStream, events: ConnectionEvents) {
        this.pc = new RTCPeerConnection({ iceServers });
        microphone.getTracks().forEach((track) => this.pc.addTrack(track, microphone));

        this.pc.onicecandidate = ({ candidate }) => events.onCandidate(candidate ? candidate.toJSON() : null);
        this.pc.ontrack = ({ streams, track }) => {
            if (streams[0]) return events.onRemoteStream(streams[0]);
            this.looseTracks ??= new MediaStream();
            this.looseTracks.addTrack(track);
            events.onRemoteStream(this.looseTracks);
        };
        this.pc.onconnectionstatechange = () => events.onStateChange(this.pc.connectionState);
    }

    async createOffer() {
        await this.pc.setLocalDescription(await this.pc.createOffer());
        return this.pc.localDescription;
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

    close() {
        this.pc.onicecandidate = null;
        this.pc.ontrack = null;
        this.pc.onconnectionstatechange = null;
        this.pc.close();
    }
}
