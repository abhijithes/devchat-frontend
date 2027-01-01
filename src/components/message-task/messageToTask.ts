import type { Message, MessageFile } from "../../constant/messages";
import type { CallSuggestion } from "../../types/call";
import type { StoredDocument } from "../../types/project";
import type { TaskInput } from "../../types/task";
import { formatSentAt } from "../../utils/date";
import { getUserPublicInfo } from "../../utils/token";

/** What the form for a new task starts with, and what it is made from. */
export interface TaskStart {
    /** Such as "From Ben's message, 29 Dec, 10:24" */
    from: string;
    name: string;
    description: string;
    files: MessageFile[];
    assigneeId?: string;
    dueDate?: string;
    origin: Pick<TaskInput, "messageId" | "suggestion">;
}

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

export const startFromMessage = (message: Message): TaskStart => {
    const { _id, senderId, text = "", files = [], createdAt } = message;
    const writer = senderId?._id === getUserPublicInfo()?.id ? "your" : senderId ? `${senderId.firstName}'s` : "a";
    return {
        from: `From ${writer} ${kindOf(message)}, ${formatSentAt(createdAt)}`,
        name: nameFrom(message),
        description: text,
        files,
        origin: { messageId: _id },
    };
};

/** A task that came up in a call. */
export const startFromCall = ({ _id, name, details = "", assignee, dueDate }: CallSuggestion, notesId: string, calledAt: string | Date): TaskStart => ({
    from: `From the call, ${formatSentAt(calledAt)}`,
    name,
    description: details,
    files: [],
    assigneeId: assignee?._id,
    dueDate: dueDate ?? undefined,
    origin: { suggestion: { notesId, id: _id } },
});
