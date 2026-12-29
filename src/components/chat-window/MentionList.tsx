import { useEffect, useRef } from "react";
import MentionBadge from "../chats/MentionBadge";
import Avatar from "../userIcon/Avatar";
import type { MentionOption } from "./useMentionList";

interface MentionListProps {
    id: string;
    query: string;
    options: MentionOption[];
    active: number;
    /** How many people "everyone" is */
    memberCount: number;
    onChoose: (option: MentionOption) => void;
}

/** Above the field, the people who can be mentioned. */
const MentionList = ({ id, query, options, active, memberCount, onChoose }: MentionListProps) => {
    const activeRef = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        activeRef.current?.scrollIntoView({ block: "nearest" });
    }, [active]);

    return (
        <div
            id={id}
            role="listbox"
            aria-label="Mention someone"
            className="absolute left-0 bottom-full z-30 mb-2 w-full max-w-85 max-h-66 overflow-y-auto no-scrollbar p-1.5 rounded-2xl bg-white border border-zinc-200 shadow-xl animate-rise-in motion-reduce:animate-none"
        >
            {options.map(({ name, person }, index) => {
                const isActive = index === active;
                const matched = name.toLowerCase().startsWith(query.toLowerCase()) ? query.length : 0;
                return (
                    <button
                        key={person?._id ?? name}
                        // The field says with it which one is chosen.
                        id={`${id}-${index}`}
                        ref={isActive ? activeRef : undefined}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        tabIndex={-1}
                        // The field keeps the focus, or a phone would close its keyboard.
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => onChoose({ name, person })}
                        className={`w-full min-h-12.5 px-2.5 py-1.5 flex items-center gap-3 rounded-xl text-left transition-colors cursor-pointer hover:bg-zinc-100 ${
                            isActive ? "bg-zinc-100" : ""
                        }`}
                    >
                        {person ? (
                            <Avatar name={person.firstName} picture={person.profilePicture} style="size-8.5" />
                        ) : (
                            <MentionBadge className="size-8.5 text-base" />
                        )}
                        <span className="flex-1 min-w-0">
                            <span className="block truncate text-[15px] font-medium">
                                {matched > 0 && <span className="text-violet-700">{name.slice(0, matched)}</span>}
                                {name.slice(matched)}
                            </span>
                            <span className="block truncate text-[13px] text-zinc-500">
                                {person ? person.email : `Notifies all ${memberCount} members`}
                            </span>
                        </span>
                    </button>
                );
            })}
        </div>
    );
};

export default MentionList;
