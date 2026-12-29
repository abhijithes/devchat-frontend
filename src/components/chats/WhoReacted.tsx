import { X } from "lucide-react";
import { useState } from "react";
import type { Reaction } from "../../constant/messages";
import { fullName } from "../../utils/fullName";
import Overlay from "../group-details/Overlay";
import Avatar from "../userIcon/Avatar";

interface WhoReactedProps {
    /** Each emoji with the people who chose it */
    groups: [string, Reaction["user"][]][];
    myId?: string;
    onTakeOff: () => void;
    onClose: () => void;
}

const ROW = "w-full flex items-center gap-3 p-2 rounded-xl text-left text-[15px] font-medium";

/** Everyone who reacted to a message, with a filter for each emoji. */
const WhoReacted = ({ groups, myId, onTakeOff, onClose }: WhoReactedProps) => {
    const [chosen, setChosen] = useState<string | null>(null);
    const total = groups.reduce((sum, [, people]) => sum + people.length, 0);
    // The last one of the chosen emoji can be taken off while this is open.
    const filter = groups.some(([emoji]) => emoji === chosen) ? chosen : null;
    const shown = filter ? groups.filter(([emoji]) => emoji === filter) : groups;

    const tab = (emoji: string | null, label: string) => (
        <button
            key={label}
            type="button"
            aria-pressed={filter === emoji}
            onClick={() => setChosen(emoji)}
            className={`shrink-0 min-h-9 px-3.5 rounded-full border text-sm transition-colors cursor-pointer ${
                filter === emoji ? "bg-black border-black text-white" : "border-zinc-300 hover:bg-zinc-100"
            }`}
        >
            {label}
        </button>
    );

    return (
        <Overlay onClose={onClose} className="items-end md:items-center md:p-5">
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Reactions"
                className="w-full md:max-w-93 px-3 pt-3 pb-5 md:pb-3 rounded-t-2xl md:rounded-2xl bg-white shadow-2xl transition-transform duration-200 ease-out starting:translate-y-full md:starting:translate-y-2 motion-reduce:transition-none"
            >
                <div className="flex items-center pl-2 pb-1">
                    <h2 className="flex-1 font-semibold">Reactions</h2>
                    <button
                        type="button"
                        autoFocus
                        onClick={onClose}
                        aria-label="Close"
                        className="size-11 shrink-0 centered rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                    >
                        <X size={22} />
                    </button>
                </div>
                <div className="flex gap-1.5 px-2 pb-2 overflow-x-auto no-scrollbar">
                    {tab(null, `All ${total}`)}
                    {groups.map(([emoji, people]) => tab(emoji, `${emoji} ${people.length}`))}
                </div>
                <ul className="max-h-[50vh] overflow-y-auto">
                    {shown.flatMap(([emoji, people]) =>
                        people.map((user, index) => {
                            const isMe = !!user && user._id === myId;
                            const row = (
                                <>
                                    <Avatar name={user?.firstName ?? "?"} picture={user?.profilePicture} style="size-10" />
                                    <span className="flex-1 min-w-0 truncate">
                                        {isMe ? "You" : user ? fullName(user) : "Someone"}
                                        {isMe && <span className="block text-[13px] font-normal text-zinc-500">Tap to remove</span>}
                                    </span>
                                    <span className="text-[22px] leading-none">{emoji}</span>
                                </>
                            );
                            return (
                                <li key={user?._id ?? `${emoji}-${index}`}>
                                    {isMe ? (
                                        <button
                                            type="button"
                                            onClick={onTakeOff}
                                            className={`${ROW} hover:bg-zinc-100 transition-colors cursor-pointer`}
                                        >
                                            {row}
                                        </button>
                                    ) : (
                                        <div className={ROW}>{row}</div>
                                    )}
                                </li>
                            );
                        }),
                    )}
                </ul>
            </div>
        </Overlay>
    );
};

export default WhoReacted;
