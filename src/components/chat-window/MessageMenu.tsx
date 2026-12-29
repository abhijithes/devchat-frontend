import { X, type LucideIcon } from "lucide-react";
import type { BaseUserInfo } from "../../constant/types";
import { fullName } from "../../utils/fullName";
import Overlay from "../group-details/Overlay";
import Avatar from "../userIcon/Avatar";

export interface MenuItem {
    label: string;
    icon: LucideIcon;
    /** The main one stands out, and a danger is red. */
    look?: "main" | "danger";
    onPress: () => void;
}

interface MessageMenuProps {
    items: MenuItem[];
    /** Where the arrow is that opened it. */
    anchor: DOMRect;
    sender?: BaseUserInfo | null;
    preview: string;
    onClose: () => void;
}

const PHONE_WIDTH = 768;
const WIDTH = 176;
const ROW_HEIGHT = 40;
const EDGE = 8;

/** Below the arrow, or above it when there is no room, and never outside the window. */
const placeFor = (anchor: DOMRect, rows: number) => {
    const height = rows * ROW_HEIGHT + 2 * EDGE;
    const left = Math.max(EDGE, Math.min(anchor.right, window.innerWidth - EDGE) - WIDTH);
    const fitsBelow = anchor.bottom + height + EDGE <= window.innerHeight;
    return { width: WIDTH, left, top: fitsBelow ? anchor.bottom + 4 : Math.max(EDGE, anchor.top - height - 4) };
};

/** What can be done with a message: at the bottom of a phone, and beside the message on a wide screen. */
export const MessageMenu = ({ items, anchor, sender, preview, onClose }: MessageMenuProps) => {
    const press = ({ onPress }: MenuItem) => {
        onClose();
        onPress();
    };

    if (window.innerWidth >= PHONE_WIDTH) {
        return (
            <Overlay onClose={onClose} className="!bg-transparent">
                <div
                    role="menu"
                    aria-label="Message options"
                    style={placeFor(anchor, items.length)}
                    className="absolute p-2 rounded-lg bg-white border border-zinc-200 shadow-xl text-sm"
                >
                    {items.map((item, index) => (
                        <button
                            key={item.label}
                            type="button"
                            role="menuitem"
                            autoFocus={index === 0}
                            onClick={() => press(item)}
                            className={`w-full h-10 px-2.5 flex items-center gap-2.5 rounded-lg transition-colors cursor-pointer ${
                                item.look === "danger" ? "hover:bg-red-100 hover:text-red-500" : "hover:bg-zinc-100"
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

    return (
        <Overlay onClose={onClose} className="items-end">
            <div
                role="menu"
                aria-label="Message options"
                className="w-full px-3 pt-4 pb-6 rounded-t-2xl bg-white shadow-2xl transition-transform duration-200 ease-out starting:translate-y-full motion-reduce:transition-none"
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
                {items.map((item) => (
                    <button
                        key={item.label}
                        type="button"
                        role="menuitem"
                        onClick={() => press(item)}
                        className={`w-full flex items-center gap-3.5 p-2 rounded-xl font-medium text-left hover:bg-zinc-100 transition-colors cursor-pointer ${
                            item.look === "main" ? "text-violet-700" : item.look === "danger" ? "text-red-600" : ""
                        }`}
                    >
                        <span
                            className={`size-11 shrink-0 centered rounded-full ${
                                item.look === "main" ? "bg-violet-100" : item.look === "danger" ? "bg-red-50" : "bg-zinc-100"
                            }`}
                        >
                            <item.icon size={20} />
                        </span>
                        {item.label}
                    </button>
                ))}
            </div>
        </Overlay>
    );
};
