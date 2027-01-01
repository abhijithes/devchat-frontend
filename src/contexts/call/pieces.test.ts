import { describe, expect, it } from "vitest";
import { Piece, Room } from "./pieces";

const STEP = 100;
const SPEECH = 0.1;
const QUIET = 0.002;

/** Plays [how loud, how many seconds] one after the other. Answers each cut with the second it came at. */
const play = (...parts: [number, number][]) => {
    const room = new Room();
    let piece = new Piece(room);
    let ms = 0;
    const cuts: [string, number][] = [];
    for (const [loudness, seconds] of parts) {
        for (let played = 0; played < seconds * 1000; played += STEP) {
            ms += STEP;
            const cut = piece.hear(loudness, STEP);
            if (!cut) continue;
            cuts.push([cut, ms / 1000]);
            piece = new Piece(room);
        }
    }
    return { cuts, piece };
};

describe("the pieces that go into the notes", () => {
    it("leave silence out", () => {
        expect(play([QUIET, 12]).cuts).toEqual([["forget", 5], ["forget", 10]]);
        // A muted microphone
        expect(play([0, 6]).cuts).toEqual([["forget", 5]]);
    });

    it("end in the first pause once they are long enough", () => {
        expect(play([SPEECH, 5], [QUIET, 1], [SPEECH, 4], [QUIET, 1]).cuts).toEqual([["send", 10.7]]);
    });

    it("go out when someone has finished, also after a few words", () => {
        const { cuts, piece } = play([SPEECH, 1], [QUIET, 4]);
        expect(cuts).toEqual([["send", 4]]);
        expect(piece.hasSpeech).toBe(false);
    });

    it("never get longer than the service takes", () => {
        const { cuts } = play([SPEECH, 60]);
        expect(cuts).toEqual([["send", 27], ["send", 54]]);
    });

    it("don't count a click, or the sound of a fan", () => {
        expect(play([QUIET, 1], [SPEECH, 0.1], [QUIET, 5]).cuts).toEqual([["forget", 5]]);
        // It takes a moment to get used to a fan. Speech above it is still heard.
        const fan = 0.012;
        expect(play([fan, 11]).cuts.every(([cut]) => cut === "forget")).toBe(true);
        expect(play([fan, 4], [SPEECH, 2], [fan, 4]).cuts).toEqual([["send", 8]]);
    });
});
