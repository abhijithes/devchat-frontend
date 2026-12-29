import { ChevronDown } from "lucide-react";

const BUTTON = "size-11 centered rounded-full bg-white border border-zinc-300 shadow-lg transition-colors cursor-pointer animate-pop-in motion-reduce:animate-none";

interface FloatingButtonsProps {
    /** Missing when there is no mention to go to. */
    onGoToMention?: () => void;
    /** Missing at the bottom already. */
    onGoDown?: () => void;
}

/** Above the field: what is out of sight in the chat. */
const FloatingButtons = ({ onGoToMention, onGoDown }: FloatingButtonsProps) => (
    <div className="flex flex-col gap-2">
        {onGoToMention && (
            <button
                type="button"
                onClick={onGoToMention}
                aria-label="Go to the message that mentions you"
                className={`${BUTTON} text-[17px] leading-none font-semibold text-violet-700 hover:bg-violet-100`}
            >
                @
            </button>
        )}
        {onGoDown && (
            <button
                type="button"
                onClick={onGoDown}
                aria-label="To the newest message"
                className={`${BUTTON} text-zinc-600 hover:text-black`}
            >
                <ChevronDown size={22} />
            </button>
        )}
    </div>
);

export default FloatingButtons;
