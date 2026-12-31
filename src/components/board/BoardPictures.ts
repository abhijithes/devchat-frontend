import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { uploadFiles } from "../../services/upload-service";
import type { BoardFile } from "../../types/board";
import type { BoardSync } from "./BoardSync";

type Api = Pick<ExcalidrawImperativeAPI, "addFiles" | "getFiles" | "getSceneElements">;
type PictureData = Parameters<Api["addFiles"]>[0][number];

/** What the server takes. Others become a PNG. */
const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_SIDE = 2000;

const asPng = async (address: string): Promise<Blob> => {
    const image = new Image();
    image.src = address;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    // A drawing has no pixels of its own, so it is made large enough to look sharp.
    const scale = Math.min(2, MAX_SIDE / Math.max(width, height, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture couldn't be read"))), "image/png"),
    );
};

const asBlob = async ({ dataURL, mimeType }: PictureData) =>
    ACCEPTED.includes(mimeType) ? (await fetch(dataURL)).blob() : asPng(dataURL);

const asDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });

/** Excalidraw wants the picture itself, also for saving the board as an image. */
const load = async ({ url }: BoardFile) => {
    try {
        const response = await fetch(url, { mode: "cors" });
        if (response.ok) return await asDataUrl(await response.blob());
    } catch (err) {
        console.warn("Could not load a picture of the board:", err);
    }
    // Enough for looking at it
    return url;
};

/**
 * The pictures on a board. The drawing only has their ids, so each one is uploaded once by whoever put it
 * there, and the others load it.
 */
export class BoardPictures {
    private readonly api: Api;
    private readonly sync: Pick<BoardSync, "addFile" | "waitFor">;
    private readonly onFail: () => void;
    /** On the server, on the way there, or given up until the next connection */
    private readonly shared = new Set<string>();
    private readonly busy = new Set<string>();
    private readonly failed = new Set<string>();

    constructor(api: Api, sync: Pick<BoardSync, "addFile" | "waitFor">, onFail: () => void) {
        this.api = api;
        this.sync = sync;
        this.onFail = onFail;
    }

    /** Pictures that others put on the board */
    receive(files: BoardFile[]) {
        for (const file of files) {
            this.shared.add(file.id);
            if (this.api.getFiles()[file.id]) continue;
            load(file).then((dataURL) =>
                this.api.addFiles([
                    { id: file.id, dataURL, mimeType: file.mimeType, created: Date.now() } as PictureData,
                ]),
            );
        }
    }

    /** The connection is back. */
    tryAgain() {
        this.failed.clear();
    }

    /** Shares what this person put on the board. Can be called after every change. */
    look() {
        for (const element of this.api.getSceneElements()) {
            if (element.type !== "image" || !element.fileId) continue;
            const id = element.fileId;
            if (this.shared.has(id) || this.busy.has(id) || this.failed.has(id)) continue;
            const picture = this.api.getFiles()[id];
            if (!picture) continue;
            this.busy.add(id);
            this.sync.waitFor(this.share(picture)).finally(() => this.busy.delete(id));
        }
    }

    private async share(picture: PictureData) {
        try {
            const blob = await asBlob(picture);
            const [{ url }] = await uploadFiles([new File([blob], `board.${blob.type.split("/")[1]}`, { type: blob.type })]);
            if (!(await this.sync.addFile({ id: picture.id, url, mimeType: blob.type }))) throw new Error("The server didn't take it");
            this.shared.add(picture.id);
        } catch (err) {
            console.error("Could not share a picture on the board:", err);
            this.failed.add(picture.id);
            this.onFail();
        }
    }
}
