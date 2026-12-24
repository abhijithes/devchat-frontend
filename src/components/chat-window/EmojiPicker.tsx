import { Smile } from "lucide-react";
import { lazy, Suspense, useRef, useState } from "react";
import type { Theme } from "emoji-picker-react";
import { isDark } from "../../utils/theme";
import { useClickOutside } from "../../utils/useClickOutside";

// Large, so it is only loaded when it is opened
const EmojiPickerLib = lazy(() => import("emoji-picker-react"));

interface EmojiPickerProps {
    onEmojiSelect: (emoji: string) => void;
}

export const EmojiPicker = ({ onEmojiSelect }: EmojiPickerProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useClickOutside(menuRef, () => setIsOpen(false), isOpen);

    return (
        <div className="relative" ref={menuRef}>
            <button onClick={() => setIsOpen(!isOpen)} className="!w-max input-grad-btn-invert centered">
                <Smile />
            </button>

            {isOpen && (
                <div className="absolute bottom-12 right-0 mb-2 z-50 drop-shadow-[0_0_10px_rgba(0,0,0,0.18)] rounded-2xl overflow-hidden">
                    <Suspense>
                        <EmojiPickerLib
                            onEmojiClick={(emojiObject) => {
                                onEmojiSelect(emojiObject.emoji);
                                setIsOpen(false);
                            }}
                            theme={(isDark() ? "dark" : "light") as Theme}
                            width={320}
                            height={400}
                        />
                    </Suspense>
                </div>
            )}
        </div>
    );
};
