import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Reaction } from "../../constant/messages";
import { fullName } from "../../utils/fullName";
import { getMyId } from "../../utils/token";
import { landEmoji, type PickedEmoji } from "../chat-window/landEmoji";
import { useLongPress } from "../chat-window/useLongPress";
import WhoReacted from "./WhoReacted";

interface ReactionsProps {
    reactions: Reaction[];
    align: "left" | "right";
    /** In a private chat, the number says nothing until both chose the same. */
    isGroup: boolean;
    /** Yours, picked a moment ago. */
    picked: PickedEmoji | null;
    onLanded: () => void;
    /** Null takes yours off. */
    onReact: (emoji: string | null) => void;
    /** What else belongs in this line */
    children?: ReactNode;
}

type People = Reaction["user"][];

const byEmoji = (reactions: Reaction[]) => {
    const groups = new Map<string, People>();
    for (const { emoji, user } of reactions) groups.set(emoji, [...(groups.get(emoji) ?? []), user]);
    return [...groups];
};

const namesOf = (people: People, myId?: string) => {
    const others = people.filter((user) => user?._id !== myId).map((user) => (user ? fullName(user) : "someone"));
    const names = others.length < people.length ? [...others, "you"] : others;
    return new Intl.ListFormat("en").format(names);
};

interface ChipProps {
    emoji: string;
    names: string;
    count: number | null;
    isMine: boolean;
    align: "left" | "right";
    onPress: () => void;
    onHold: () => void;
}

const ReactionChip = ({ emoji, names, count, isMine, align, onPress, onHold }: ChipProps) => {
    const holdToSeeWho = useLongPress(onHold);
    return (
        <button
            type="button"
            {...holdToSeeWho}
            onClick={onPress}
            data-emoji={emoji}
            aria-pressed={isMine}
            aria-label={`${emoji} from ${names}`}
            className={`group/chip relative h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full text-[13px] font-medium select-none [-webkit-touch-callout:none] transition-colors cursor-pointer ${
                isMine ? "bg-violet-100 text-violet-700 hover:bg-violet-200" : "bg-white text-zinc-600 hover:bg-zinc-200"
            }`}
        >
            <span className="text-base leading-none">{emoji}</span>
            {count}
            <span
                aria-hidden="true"
                className={`hidden pointer-fine:block pointer-events-none absolute bottom-full z-30 mb-1.5 w-max max-w-60 px-2.5 py-1.5 rounded-lg bg-black text-white text-left text-[13px] font-normal opacity-0 group-hover/chip:opacity-100 group-hover/chip:delay-200 group-focus-visible/chip:opacity-100 transition-opacity ${
                    align === "right" ? "right-0" : "left-0"
                }`}
            >
                {names}
            </span>
        </button>
    );
};

/** Under a message: one chip for each emoji. Pressing one adds yours, and holding it shows who reacted. */
const Reactions = ({ reactions, align, isGroup, picked, onLanded, onReact, children }: ReactionsProps) => {
    const [isShowingWho, setIsShowingWho] = useState(false);
    const listRef = useRef<HTMLDivElement>(null);
    const myId = getMyId();

    // The chip appears a moment after the emoji was picked.
    useLayoutEffect(() => {
        if (!picked) return;
        const chips = listRef.current?.querySelectorAll<HTMLElement>("[data-emoji]") ?? [];
        const chip = [...chips].find(({ dataset }) => dataset.emoji === picked.emoji);
        if (!chip) return;
        landEmoji(picked, chip);
        onLanded();
    }, [picked, reactions, onLanded]);

    if (reactions.length === 0 && !children) return null;

    return (
        <div ref={listRef} className={`mt-1.5 flex flex-wrap gap-1.5 ${align === "right" ? "justify-end" : ""}`}>
            {byEmoji(reactions).map(([emoji, people]) => {
                const isMine = people.some((user) => user?._id === myId);
                return (
                    <ReactionChip
                        key={emoji}
                        emoji={emoji}
                        names={namesOf(people, myId)}
                        count={isGroup || people.length > 1 ? people.length : null}
                        isMine={isMine}
                        align={align}
                        onPress={() => onReact(isMine ? null : emoji)}
                        onHold={() => setIsShowingWho(true)}
                    />
                );
            })}
            {children}
            {isShowingWho && reactions.length > 0 && (
                <WhoReacted
                    groups={byEmoji(reactions)}
                    myId={myId}
                    onTakeOff={() => {
                        onReact(null);
                        setIsShowingWho(false);
                    }}
                    onClose={() => setIsShowingWho(false)}
                />
            )}
        </div>
    );
};

export default Reactions;
