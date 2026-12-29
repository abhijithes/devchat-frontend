import type { Message, MessageFile } from "../../constant/messages";
import type { StoredDocument } from "../../types/project";

const MAX_NAME = 120;

/** A name for the task: the first sentence, or nothing for code, files and voice messages. */
export const nameFrom = ({ text = "", messageType }: Message) => {
    if (messageType !== "text") return "";
    const [line] = text.trim().split("\n");
    const [sentence] = /^.*?[.!?](?=\s|$)/.exec(line) ?? [line];
    return sentence.replace(/\.$/, "").slice(0, MAX_NAME);
};

/** What the message is, for "From Ben's ..." */
export const kindOf = ({ text, files = [], messageType }: Message) => {
    if (messageType === "voice") return "voice message";
    if (text || files.length === 0) return "message";
    return files.every(isPicture) ? "picture" : "file";
};

export const isPicture = ({ type, url }: MessageFile) => type === "image" || /\.(jpg|jpeg|png|webp|gif)$/i.test(url);

export const fileName = (file: MessageFile) =>
    file.originalName || (isPicture(file) ? "Picture" : file.type === "audio" ? "Voice message" : "File");

/** A file of a message, as a task keeps it. */
export const toDocument = (file: MessageFile): StoredDocument => ({
    fileName: file.public_id ?? fileName(file),
    originalName: fileName(file),
    fileUrl: file.url,
});
