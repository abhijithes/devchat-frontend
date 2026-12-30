import { X, type LucideIcon } from "lucide-react";
import { useState } from "react";
import type { BaseUserInfo } from "../../constant/types";
import { fullName } from "../../utils/fullName";
import { useIsPhone } from "../../utils/useIsPhone";
import Overlay from "../group-details/Overlay";
import Avatar from "../userIcon/Avatar";
import type { PickedEmoji } from "./landEmoji";
import { ReactionPicker } from "./ReactionPicker";

export interface MenuItem {
    label: string;
    icon: LucideIcon;
    /** The main one stands out, and a danger is red. */
    look?: "main" | "danger";
    onPress: () => void;
}

interface MessageMenuProps {
    /** On a wide screen, the actions and the emojis have a button each. A phone shows both together. */
    part: "actions" | "emojis";
    items: MenuItem[];
    /** Missing while nobody can react, because the message isn't saved yet. */
    reaction?: { mine?: string; onPick: (picked: PickedEmoji) => void };
    /** What opened it */
    anchor: DOMRect;
    align: "left" | "right";
    sender?: BaseUserInfo | null;
    preview: string;
    onClose: () => void;
}

const ROW_HEIGHT = 40;
const EDGE = 8;
const SIZES = { actions: 184, emojis: 306, allEmojis: 352 };

/** Below what opened it, or above when there is no room, and never outside the window. */
const placeFor = (anchor: DOMRect, align: "left" | "right", width: number, height: number) => {
    const wanted = align === "right" ? anchor.right - width : anchor.left;
    const left = Math.max(EDGE, Math.min(wanted, window.innerWidth - EDGE - width));
    const fitsBelow = anchor.bottom + height + EDGE + 6 <= window.innerHeight;
    return { width, left, top: fitsBelow ? anchor.bottom + 6 : Math.max(EDGE, anchor.top - height - 6) };
};

/** What can be done with a message: at the bottom of a phone, and beside the message on a wide screen. */
export const MessageMenu = ({ part, items, reaction, anchor, align, sender, preview, onClose }: MessageMenuProps) => {
    const isPhone = useIsPhone();
    const [isShowingAll, setIsShowingAll] = useState(false);

    const press = ({ onPress }: MenuItem) => {
        onClose();
        onPress();
    };
    const emojis = reaction && (
        <ReactionPicker
            mine={reaction.mine}
            isWide={!isPhone}
            isShowingAll={isShowingAll}
            onShowAll={() => setIsShowingAll(true)}
            onPick={(picked) => {
                onClose();
                reaction.onPick(picked);
            }}
        />
    );

    if (!isPhone && part === "emojis") {
        const width = isShowingAll ? SIZES.allEmojis : SIZES.emojis;
        return (
            <Overlay onClose={onClose} className="!bg-transparent">
                <div
                    style={placeFor(anchor, align, width, isShowingAll ? 370 : 54)}
                    className={`absolute p-1.5 bg-white border border-zinc-200 shadow-xl animate-rise-in motion-reduce:animate-none ${
                        isShowingAll ? "rounded-2xl" : "rounded-full"
                    }`}
                >
                    {emojis}
                </div>
            </Overlay>
        );
    }

    if (!isPhone) {
        return (
            <Overlay onClose={onClose} className="!bg-transparent">
                <div
                    role="menu"
                    aria-label="Message options"
                    style={placeFor(anchor, align, SIZES.actions, items.length * ROW_HEIGHT + 18)}
                    className="absolute p-2 rounded-xl bg-white border border-zinc-200 shadow-xl text-sm animate-rise-in motion-reduce:animate-none"
                >
                    {items.map((item, index) => (
                        <button
                            key={item.label}
                            type="button"
                            role="menuitem"
                            autoFocus={index === 0}
                            onClick={() => press(item)}
                            className={`w-full h-10 px-2.5 flex items-center gap-2.5 rounded-lg transition-colors cursor-pointer ${
                                item.look === "danger" ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-zinc-100"
                            } ${item.look === "main" ? "font-medium text-violet-700" : ""}`}
                        >
                            <item.icon size={18} />
                            {item.label}
                        </button>
                    ))}
                </div>
            </Overlay>
        );
    }

    const isDanger = ({ look }: MenuItem) => look === "danger";
    return (
        <Overlay onClose={onClose} className="items-end">
            <div
                role="menu"
                aria-label="Message options"
                className="w-full px-3 pt-4 pb-5 rounded-t-2xl bg-white shadow-2xl transition-transform duration-[260ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] starting:translate-y-full motion-reduce:transition-none"
            >
                <div className="flex items-center gap-3.5 px-2 pb-3">
                    <Avatar name={sender?.firstName} picture={sender?.profilePicture} style="size-11" />
                    <div className="flex-1 min-w-0">
                        {sender && <p className="truncate font-semibold">{fullName(sender)}</p>}
                        <p className="truncate text-sm text-zinc-500">{preview}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="size-11 shrink-0 centered rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                    >
                        <X size={22} />
                    </button>
                </div>
                {emojis}
                {!isShowingAll && (
                    <div className="flex pt-4">
                        {items.filter((item) => !isDanger(item)).map((item) => (
                            <button
                                key={item.label}
                                type="button"
                                role="menuitem"
                                onClick={() => press(item)}
                                className={`flex-1 py-1.5 flex flex-col items-center gap-1.5 rounded-xl text-[13px] leading-tight text-center font-medium active:bg-zinc-100 transition-colors cursor-pointer ${
                                    item.look === "main" ? "text-violet-700" : ""
                                }`}
                            >
                                <span
                                    className={`size-11.5 centered rounded-full ${
                                        item.look === "main" ? "bg-violet-100" : "bg-zinc-100 text-zinc-700"
                                    }`}
                                >
                                    <item.icon size={20} />
                                </span>
                                {item.label}
                            </button>
                        ))}
                    </div>
                )}
                {!isShowingAll &&
                    items.filter(isDanger).map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            role="menuitem"
                            onClick={() => press(item)}
                            className="w-full min-h-11.5 mt-2 centered gap-2 rounded-xl text-[15px] font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                            <item.icon size={18} />
                            {item.label}
                        </button>
                    ))}
            </div>
        </Overlay>
    );
};
