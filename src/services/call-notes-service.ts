import { isAxiosError } from "axios";
import { endpoints } from "../constant/constant";
import type { SpokenLine } from "../types/call";
import api from "../utils/axios";

const RETRY_AFTER_MS = [1_000, 4_000, 10_000];

const makeKey = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

/** Sends a piece of what this person said in a call. Tries again when the connection was lost. */
export const sendSpeech = async (callId: string, { sound, startedAt }: { sound: Blob; startedAt: number }): Promise<void> => {
    // The same each time, so the server counts it once.
    const key = makeKey();
    for (let tries = 0; ; tries += 1) {
        const ago = (performance.now() - startedAt) / 1000;
        try {
            await api.post(endpoints.sendSpeech(callId), sound, { params: { key, ago }, headers: { "Content-Type": sound.type } });
            return;
        } catch (err) {
            const status = isAxiosError(err) ? err.response?.status : undefined;
            const isRefused = status !== undefined && status < 500;
            if (isRefused || tries >= RETRY_AFTER_MS.length) throw err;
            await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS[tries]));
        }
    }
};

/** Everything that was said. Only for the people who were in the call. */
export const getSpokenLines = async (notesId: string): Promise<SpokenLine[]> => {
    const { data } = await api.get<{ lines: SpokenLine[] }>(endpoints.spokenLines(notesId));
    return data.lines;
};

export const writeNotesAgain = async (notesId: string): Promise<void> => {
    await api.post(endpoints.writeNotesAgain(notesId));
};

export const skipSuggestion = async (notesId: string, suggestionId: string, isSkipped: boolean): Promise<void> => {
    await api.patch(endpoints.callSuggestion(notesId, suggestionId), { isSkipped });
};

export const deleteCallNotes = async (notesId: string): Promise<void> => {
    await api.delete(endpoints.callNotes(notesId));
};
