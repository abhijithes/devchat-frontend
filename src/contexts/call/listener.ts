import { Piece, Room } from "./pieces";

/** Every browser records one of these. Small ones first. */
const TYPES = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"];
/** Enough for speech. Half a minute has about 110 KB. */
const BITS_PER_SECOND = 32_000;

const recordingType = () => TYPES.find((type) => MediaRecorder.isTypeSupported(type));

/** Whether this browser can turn what someone says into pieces for the notes. */
export const canListen = () =>
    typeof MediaRecorder !== "undefined" && typeof AudioWorkletNode !== "undefined" && !!recordingType();

export interface SpeechPiece {
    sound: Blob;
    /** When it began, on the clock of performance.now() */
    startedAt: number;
}

interface Recording {
    recorder: MediaRecorder;
    piece: Piece;
    /** Set when it was cut. When the microphone stopped first, it depends on what is in it. */
    isWanted?: boolean;
}

/**
 * Records this person's own microphone while notes are taken, and hands it on in pieces that end in a pause.
 * Silence is left out. A muted microphone gives silence, so nothing that is said then is recorded.
 */
export class Listener {
    private readonly context = new AudioContext();
    private readonly findMicrophone: () => MediaStreamTrack | undefined;
    private readonly onPiece: (piece: SpeechPiece) => void;
    private meter?: AudioWorkletNode;
    private source?: MediaStreamAudioSourceNode;
    private track?: MediaStreamTrack;
    private recording?: Recording;
    private readonly room = new Room();
    private isStopped = false;

    /** `findMicrophone` is asked again and again, because a call can change to another one, such as a headset. */
    constructor(findMicrophone: () => MediaStreamTrack | undefined, onPiece: (piece: SpeechPiece) => void) {
        this.findMicrophone = findMicrophone;
        this.onPiece = onPiece;
    }

    async start() {
        await this.context.audioWorklet.addModule("/listen.worklet.js");
        if (this.isStopped) return;
        this.meter = new AudioWorkletNode(this.context, "loudness-meter");
        this.meter.port.onmessage = ({ data }: MessageEvent<{ loudness: number; ms: number }>) => this.hear(data.loudness, data.ms);
        // It gives silence. Without this, some browsers don't run it.
        this.meter.connect(this.context.destination);
        this.followMicrophone();
        await this.context.resume();
    }

    private followMicrophone() {
        const track = this.findMicrophone();
        if (track === this.track || !track || track.readyState === "ended") return;
        this.track = track;
        this.source?.disconnect();
        this.source = this.context.createMediaStreamSource(new MediaStream([track]));
        if (this.meter) this.source.connect(this.meter);
        this.cut();
    }

    private hear(loudness: number, ms: number) {
        if (this.isStopped) return;
        this.followMicrophone();
        const cut = this.recording?.piece.hear(loudness, ms);
        if (cut) this.cut(cut === "send");
    }

    /** The next recording starts before this one ends, so no sound falls in between. */
    private cut(isWanted?: boolean) {
        const before = this.recording;
        this.recording = this.record();
        this.end(before, isWanted);
    }

    private end(recording?: Recording, isWanted?: boolean) {
        if (!recording) return;
        recording.isWanted ??= isWanted ?? recording.piece.hasSpeech;
        if (recording.recorder.state !== "inactive") recording.recorder.stop();
    }

    private record(): Recording | undefined {
        if (!this.track || this.track.readyState === "ended") return undefined;
        const recorder = new MediaRecorder(new MediaStream([this.track]), {
            mimeType: recordingType(),
            audioBitsPerSecond: BITS_PER_SECOND,
        });
        const recording: Recording = { recorder, piece: new Piece(this.room) };
        const startedAt = performance.now();
        const parts: Blob[] = [];
        recorder.ondataavailable = ({ data }) => void (data.size > 0 && parts.push(data));
        recorder.onstop = () => {
            const isWanted = recording.isWanted ?? recording.piece.hasSpeech;
            if (isWanted && parts.length > 0) this.onPiece({ sound: new Blob(parts, { type: recorder.mimeType }), startedAt });
        };
        recorder.start();
        return recording;
    }

    /** Hands on what was said last. */
    stop() {
        if (this.isStopped) return;
        this.isStopped = true;
        this.end(this.recording);
        this.source?.disconnect();
        this.meter?.disconnect();
        this.context.close().catch(() => {});
    }
}
