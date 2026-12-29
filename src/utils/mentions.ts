import type { Message } from "../constant/messages";
import type { BaseUserInfo } from "../constant/types";
import type { ChatsListType } from "../types/chat";
import { fullName } from "./fullName";

// The server decides who a message mentions. These rules are the same as in its
// mention.service.js, so that the names have their color before it has answered.

export const EVERYONE = "everyone";

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export interface TextPart {
    text: string;
    /** This part is one of the names, with the "@". */
    isName: boolean;
}

/** Cuts a text at the names after an "@". Not inside a word, an email or a link. */
export const splitAtNames = (text: string, names: string[]): TextPart[] => {
    const known = names.filter(Boolean);
    if (known.length === 0 || !text.includes("@")) return [{ text, isName: false }];

    // The longest first, so "@Ann Lee" isn't taken for someone called Ann. The character
    // before is matched instead of looked back at, which older iPhones can't do.
    const oneOf = [...known].sort((a, b) => b.length - a.length).map(escaped).join("|");
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_/])(@(?:${oneOf}))(?![\\p{L}\\p{N}_])`, "giu");

    const parts: TextPart[] = [];
    let end = 0;
    for (const { index, 1: before, 2: name } of text.matchAll(pattern)) {
        const start = index + before.length;
        if (start > end) parts.push({ text: text.slice(end, start), isName: false });
        parts.push({ text: name, isName: true });
        end = start + name.length;
    }
    if (end < text.length) parts.push({ text: text.slice(end), isName: false });
    return parts;
};

/** Who may be mentioned in a chat: nobody in a private one, and everyone at once only by a group admin. */
export const mentionable = (chat: ChatsListType | null, myId?: string) => {
    if (chat?.type !== "group") return { people: [], canCallEveryone: false };
    return {
        people: chat.allMembers.filter(({ _id }) => _id !== myId),
        canCallEveryone: !!myId && !!chat.admins?.includes(myId),
    };
};

/** The mentions in a text that is on its way to the server. */
export const findMentions = (
    text: string,
    people: BaseUserInfo[],
    canCallEveryone: boolean,
): Pick<Message, "mentions" | "mentionsEveryone"> => {
    const names = [...people.map(fullName), ...(canCallEveryone ? [EVERYONE] : [])];
    const written = splitAtNames(text, names).filter(({ isName }) => isName).map((part) => part.text.slice(1));
    const isSame = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
    return {
        mentions: [...new Set(written)].flatMap((name) =>
            people.filter((person) => isSame(fullName(person), name)).map(({ _id }) => ({ user: _id, name })),
        ),
        mentionsEveryone: canCallEveryone && written.some((name) => isSame(name, EVERYONE)),
    };
};

/** Whether someone else's message calls this person. */
export const callsMe = ({ senderId, mentions, mentionsEveryone }: Message, myId?: string) =>
    senderId?._id !== myId && (!!mentionsEveryone || !!mentions?.some(({ user }) => user === myId));

/** The names to color in a message, and which of them mean this person. */
export const namesIn = (message: Message, myId?: string) => {
    const { mentions = [], mentionsEveryone } = message;
    const isForMe = callsMe(message, myId);
    return [
        ...mentions.map(({ user, name }) => ({ name, isYou: isForMe && user === myId })),
        ...(mentionsEveryone ? [{ name: EVERYONE, isYou: isForMe }] : []),
    ];
};
