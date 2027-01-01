// Runs beside the page and tells it ten times a second how loud the microphone is. The page cuts what
// someone says into pieces by that (src/contexts/call/pieces.ts). A timer in the page would stand still
// while DevChat is in the background.
class LoudnessMeter extends AudioWorkletProcessor {
    constructor() {
        super();
        this.sum = 0;
        this.count = 0;
    }

    process([input]) {
        const samples = input[0];
        // Nothing comes in while the microphone is being changed. That time counts as silence.
        const length = samples ? samples.length : 128;
        if (samples) for (const sample of samples) this.sum += sample * sample;
        this.count += length;

        if (this.count >= sampleRate / 10) {
            this.port.postMessage({ loudness: Math.sqrt(this.sum / this.count), ms: (this.count / sampleRate) * 1000 });
            this.sum = 0;
            this.count = 0;
        }
        return true;
    }
}

registerProcessor("loudness-meter", LoudnessMeter);
