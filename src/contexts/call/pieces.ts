/** The service that turns speech into text takes 30 seconds at once. */
const LONGEST_MS = 27_000;
/** From here on, a short pause is a good place to cut. Shorter pieces lack context, and words get lost. */
const LONG_ENOUGH_MS = 8_000;
const SHORT_PAUSE_MS = 700;
/** They have finished, so what they said can go. */
const LONG_PAUSE_MS = 3_000;
/** Silence isn't sent, because every second costs. */
const SILENCE_MS = 5_000;
/** Less than this is a click or a cough. */
const SHORTEST_SPEECH_MS = 250;

/** Quieter than this is never speech. */
const QUIETEST = 0.006;
/** Speech is this much louder than the room. */
const ABOVE_ROOM = 3;
/** No room is louder than this. Otherwise, someone who talks without a pause would become the room. */
const LOUDEST_ROOM = 0.02;

/** How loud the room is when nobody speaks. It falls at once and rises slowly, so speech doesn't count as the room. */
export class Room {
    private loudness = QUIETEST;

    isSpeech(loudness: number) {
        const now = Math.min(loudness, LOUDEST_ROOM);
        this.loudness = now < this.loudness ? now : this.loudness + (now - this.loudness) * 0.002;
        return loudness > Math.max(QUIETEST, this.loudness * ABOVE_ROOM);
    }
}

/** What to do with a piece: send it, or forget it. */
export type Cut = "send" | "forget";

/** Decides where one piece of speech ends. */
export class Piece {
    private readonly room: Room;
    private length = 0;
    private speech = 0;
    private pause = 0;

    constructor(room: Room) {
        this.room = room;
    }

    /** The next `ms` were this loud. Answers when the piece should end here. */
    hear(loudness: number, ms: number): Cut | null {
        const isSpeech = this.room.isSpeech(loudness);
        this.length += ms;
        this.pause = isSpeech ? 0 : this.pause + ms;
        if (isSpeech) this.speech += ms;

        if (!this.hasSpeech) return this.length >= SILENCE_MS && this.pause >= SHORT_PAUSE_MS ? "forget" : null;
        const isOver =
            this.length >= LONGEST_MS ||
            this.pause >= LONG_PAUSE_MS ||
            (this.length >= LONG_ENOUGH_MS && this.pause >= SHORT_PAUSE_MS);
        return isOver ? "send" : null;
    }

    get hasSpeech() {
        return this.speech >= SHORTEST_SPEECH_MS;
    }
}
