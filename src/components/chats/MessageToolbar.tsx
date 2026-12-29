import { Ellipsis, Reply, Smile } from "lucide-react";
import { useRef } from "react";

interface MessageToolbarProps {
    align: "left" | "right";
    /** Its menu or its emojis are open. */
    open?: "actions" | "emojis";
    onOpen: (part: "actions" | "emojis", anchor: DOMRect) => void;
    /** Missing while the message isn't saved yet. Then nobody can react or reply. */
    onReply?: () => void;
}

const BUTTON = "size-8 centered rounded-[10px] text-zinc-600 hover:bg-violet-100 hover:text-violet-700 aria-expanded:bg-violet-100 aria-expanded:text-violet-700 transition-colors cursor-pointer";

/** Beside a message on a wide screen, so it never covers the words. It shows when the mouse or the keyboard is on the message. */
const MessageToolbar = ({ align, open, onOpen, onReply }: MessageToolbarProps) => {
    const ref = useRef<HTMLDivElement>(null);
    const openPart = (part: "actions" | "emojis") => () => {
        if (ref.current) onOpen(part, ref.current.getBoundingClientRect());
    };

    return (
        // The gap to the message belongs to it, so it doesn't vanish on the way there.
        <div
            className={`absolute top-0 z-30 transition duration-150 motion-reduce:transition-none ${
                align === "right" ? "right-full pr-1.5" : "left-full pl-1.5"
            } ${
                open
                    ? ""
                    : `opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 group-hover:translate-x-0 group-focus-within:translate-x-0 ${
                          align === "right" ? "translate-x-1" : "-translate-x-1"
                      }`
            }`}
        >
            <div ref={ref} className="flex p-0.5 rounded-xl bg-white border border-zinc-200">
                {onReply && (
                    <>
                        <button
                            type="button"
                            aria-label="React"
                            aria-expanded={open === "emojis"}
                            onClick={openPart("emojis")}
                            className={BUTTON}
                        >
                            <Smile size={18} />
                        </button>
                        <button type="button" aria-label="Reply" onClick={onReply} className={BUTTON}>
                            <Reply size={18} />
                        </button>
                    </>
                )}
                <button
                    type="button"
                    aria-label="Message options"
                    aria-haspopup="menu"
                    aria-expanded={open === "actions"}
                    onClick={openPart("actions")}
                    className={BUTTON}
                >
                    <Ellipsis size={18} />
                </button>
            </div>
        </div>
    );
};

export default MessageToolbar;
