import type { EmojiStyle, Theme } from "emoji-picker-react";
import { Plus } from "lucide-react";
import { lazy, Suspense, type CSSProperties } from "react";
import { isDark } from "../../utils/theme";
import Spinner from "../loaders/Spinner";
import type { PickedEmoji } from "./landEmoji";

// Large, so it is only loaded when it is opened
const EmojiPickerLib = lazy(() => import("emoji-picker-react"));

const QUICK = ["👍", "❤️", "😂", "🎉", "👀", "✅"];

// The app's own colors in place of the picker's
const COLORS = {
    "--epr-bg-color": "var(--color-white)",
    "--epr-category-label-bg-color": "var(--color-white)",
    "--epr-picker-border-color": "transparent",
    "--epr-search-input-bg-color": "var(--color-zinc-100)",
    "--epr-hover-bg-color": "var(--color-violet-100)",
    "--epr-focus-bg-color": "var(--color-violet-100)",
} as CSSProperties;

interface ReactionPickerProps {
    /** The one you gave already. Picking it again takes it off. */
    mine?: string;
    /** On a phone, the circles fill the width. */
    isWide: boolean;
    /** All emojis in place of the first few */
    isShowingAll: boolean;
    onShowAll: () => void;
    onPick: (picked: PickedEmoji) => void;
}

export const ReactionPicker = ({ mine, isWide, isShowingAll, onShowAll, onPick }: ReactionPickerProps) => {
    if (isShowingAll) {
        return (
            <Suspense
                fallback={
                    <div className="h-88 centered">
                        <Spinner />
                    </div>
                }
            >
                <EmojiPickerLib
                    onEmojiClick={({ emoji }, event) =>
                        onPick({ emoji, from: (event.target as Element).getBoundingClientRect() })
                    }
                    theme={(isDark() ? "dark" : "light") as Theme}
                    // As it will look under the message
                    emojiStyle={"native" as EmojiStyle}
                    previewConfig={{ showPreview: false }}
                    autoFocusSearch={isWide}
                    width="100%"
                    height={352}
                    style={COLORS}
                />
            </Suspense>
        );
    }

    const look = `centered rounded-full leading-none transition cursor-pointer hover:scale-110 active:scale-90 animate-pop-in motion-reduce:animate-none ${
        isWide ? "size-10 text-[22px] hover:bg-zinc-100" : "flex-1 max-w-12 aspect-square text-[25px] bg-zinc-100"
    }`;
    const delay = (index: number) => ({ animationDelay: `${40 + index * 22}ms` });

    return (
        <div role="group" aria-label="React" className={`flex ${isWide ? "gap-0.5" : "justify-between gap-1"}`}>
            {QUICK.map((emoji, index) => (
                <button
                    key={emoji}
                    type="button"
                    aria-label={`React with ${emoji}`}
                    aria-pressed={emoji === mine}
                    autoFocus={isWide && index === 0}
                    onClick={({ currentTarget }) => onPick({ emoji, from: currentTarget.getBoundingClientRect() })}
                    style={delay(index)}
                    className={`${look} ${emoji === mine ? "!bg-violet-100" : ""}`}
                >
                    {emoji}
                </button>
            ))}
            <button
                type="button"
                aria-label="More emojis"
                onClick={onShowAll}
                style={delay(QUICK.length)}
                className={`${look} text-zinc-600`}
            >
                <Plus size={22} />
            </button>
        </div>
    );
};
