import { X } from "lucide-react";
import { useState } from "react";
import type { MessageQuote } from "../../constant/messages";
import { Quote } from "../chats/Quote";
import { quotedName } from "./messagePreview";

/** Above the field: the message that is being answered. */
const ReplyStrip = ({ quote, onCancel }: { quote: MessageQuote | null; onCancel: () => void }) => {
    // The last one stays while it closes.
    const [shown, setShown] = useState(quote);
    if (quote && quote !== shown) setShown(quote);
    const name = shown && quotedName(shown);

    return (
        <div
            inert={!quote}
            className={`w-full grid transition-all duration-200 ease-out motion-reduce:transition-none ${
                quote ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
            }`}
        >
            <div className="overflow-hidden">
                {shown && (
                    <div className="flex items-center gap-2 mb-3 pl-3 pr-1 py-1 rounded-lg bg-zinc-100">
                        <Quote
                            quote={shown}
                            title={name === "You" ? "Replying to yourself" : `Replying to ${name}`}
                            isOneLine
                        />
                        <button
                            type="button"
                            onClick={onCancel}
                            aria-label="Don't reply to this message"
                            className="size-10 shrink-0 centered rounded-lg text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ReplyStrip;
