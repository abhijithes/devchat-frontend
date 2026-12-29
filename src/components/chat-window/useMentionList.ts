import { useState, type KeyboardEvent, type RefObject } from "react";
import type { BaseUserInfo } from "../../constant/types";
import { fullName } from "../../utils/fullName";
import { EVERYONE } from "../../utils/mentions";

export interface MentionOption {
    name: string;
    /** Missing for "everyone". */
    person?: BaseUserInfo;
}

const STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };

/** The "@" before the cursor, and what is written after it so far. */
const mentionAt = (field: HTMLTextAreaElement) => {
    const match = /(?:^|[^\p{L}\p{N}_/])@([^@\n]{0,60})$/u.exec(field.value.slice(0, field.selectionStart));
    return match && { query: match[1], start: field.selectionStart - match[1].length - 1 };
};

/** People whose first name begins like that come before those with another name that does. */
const optionsFor = (query: string, people: BaseUserInfo[], canCallEveryone: boolean): MentionOption[] => {
    const wanted = query.toLowerCase();
    const options = people
        .map((person) => ({ person, name: fullName(person), at: ` ${fullName(person)}`.toLowerCase().indexOf(` ${wanted}`) }))
        .filter(({ name, at }) => name && at >= 0)
        .sort((a, b) => Number(a.at > 0) - Number(b.at > 0))
        .map(({ person, name }): MentionOption => ({ person, name }));
    if (canCallEveryone && EVERYONE.startsWith(wanted)) options.push({ name: EVERYONE });
    // Written out already, so Enter sends the message.
    return options.length === 1 && options[0].name.toLowerCase() === wanted ? [] : options;
};

/** The list of people that opens after an "@". The field keeps the focus, and its keys move through the list. */
export const useMentionList = (
    fieldRef: RefObject<HTMLTextAreaElement | null>,
    people: BaseUserInfo[],
    canCallEveryone: boolean,
    onChange: () => void,
) => {
    const [mention, setMention] = useState<{ query: string; start: number } | null>(null);
    const [active, setActive] = useState(0);
    const options = mention ? optionsFor(mention.query, people, canCallEveryone) : [];

    const close = () => setMention(null);

    /** Call it when the text or the cursor changed. */
    const look = () => {
        const field = fieldRef.current;
        const found = field && mentionAt(field);
        if (found?.query !== mention?.query || found?.start !== mention?.start) setActive(0);
        setMention(found);
    };

    const choose = ({ name }: MentionOption) => {
        const field = fieldRef.current;
        if (!field || !mention) return;
        const end = mention.start + 1 + mention.query.length;
        const hasSpace = field.value[end] === " ";
        field.setRangeText(`@${name} `, mention.start, hasSpace ? end + 1 : end, "end");
        field.focus();
        close();
        onChange();
    };

    /** Answers whether the key was for the list. */
    const handleKey = (event: KeyboardEvent) => {
        if (options.length === 0) return false;
        const step = STEPS[event.key];
        if (step) setActive((active + step + options.length) % options.length);
        else if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") choose(options[active]);
        else if (event.key === "Escape") close();
        else return false;
        event.preventDefault();
        return true;
    };

    return { query: mention?.query ?? "", options, active, look, close, choose, handleKey };
};
