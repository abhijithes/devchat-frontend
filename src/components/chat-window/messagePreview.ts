import type { Message, MessageQuote } from "../../constant/messages";
import { fullName } from "../../utils/fullName";
import { getMyId } from "../../utils/token";
import { withShortLinks } from "../github-cards/githubLink";
import { fileName, isPicture } from "../message-task/messageToTask";

/** A message in one line, for where the whole one doesn't fit. */
export const previewOf = ({ text, files = [], messageType }: Pick<MessageQuote, "text" | "files" | "messageType">) => {
    if (messageType === "voice") return "Voice message";
    if (text) return messageType === "code" ? text : withShortLinks(text);
    if (files.length === 0) return "Message";
    return isPicture(files[0]) ? "Photo" : fileName(files[0]);
};

/** Whose words a quote holds */
export const quotedName = ({ senderId }: MessageQuote) => {
    if (!senderId) return "Someone";
    return senderId._id === getMyId() ? "You" : fullName(senderId);
};

/** A message as its answers quote it. */
export const quoteOf = ({ _id, senderId, text, messageType, files }: Message): MessageQuote => ({
    _id,
    senderId,
    text,
    messageType,
    files: files?.slice(0, 1),
});
