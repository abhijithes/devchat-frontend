import { AxiosError, type AxiosResponse } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API } from "../test/server";
import api from "../utils/axios";
import { sendSpeech } from "./call-notes-service";

const refusal = (status: number) => new AxiosError("No", undefined, undefined, undefined, { status } as AxiosResponse);

describe("sending what someone said in a call", () => {
    const sound = new Blob(["Hello"], { type: "audio/webm;codecs=opus" });

    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    it("tries again after a lost connection, as the same piece and with the time that passed", async () => {
        const post = vi.spyOn(api, "post").mockRejectedValueOnce(new AxiosError("Network Error")).mockRejectedValueOnce(refusal(502)).mockResolvedValue({});
        const startedAt = performance.now() - 2_000;
        const sending = sendSpeech("g-1", { sound, startedAt });
        await vi.advanceTimersByTimeAsync(5_000);
        await sending;

        expect(post.mock.calls.map(([address]) => address)).toEqual(Array(3).fill(`${API}/call/notes/g-1/sound`));
        const params = post.mock.calls.map(([, , config]) => config?.params as { key: string; ago: number });
        expect(params.map(({ ago }) => Math.round(ago))).toEqual([2, 3, 7]);
        expect(new Set(params.map(({ key }) => key)).size).toBe(1);
        expect(post.mock.calls[0][2]?.headers).toEqual({ "Content-Type": "audio/webm;codecs=opus" });
    });

    it("gives up at once when the server doesn't want it", async () => {
        const post = vi.spyOn(api, "post").mockRejectedValue(refusal(410));
        await expect(sendSpeech("g-1", { sound, startedAt: 0 })).rejects.toThrow();
        expect(post).toHaveBeenCalledTimes(1);
    });
});
