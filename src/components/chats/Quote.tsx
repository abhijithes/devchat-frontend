import { Reply, Trash2 } from "lucide-react";
import type { MessageQuote } from "../../constant/messages";
import { previewOf, quotedName } from "../chat-window/messagePreview";
import { isPicture } from "../message-task/messageToTask";

interface QuoteProps {
    quote: MessageQuote;
    /** In place of the writer's name */
    title?: string;
    isOneLine?: boolean;
}

/** Who wrote a message and how it begins. */
export const Quote = ({ quote, title = quotedName(quote), isOneLine = false }: QuoteProps) => {
    const picture = quote.files?.find(isPicture);
    return (
        <>
            <span className="flex-1 min-w-0">
                <span className="flex items-center gap-1.5 text-[13px] font-medium text-violet-700">
                    <Reply size={14} className="shrink-0" />
                    <span className="truncate">{title}</span>
                </span>
                <span
                    className={`${isOneLine ? "line-clamp-1" : "line-clamp-2"} break-words text-zinc-600 ${
                        quote.messageType === "code" ? "font-mono text-xs leading-5" : "text-[13px] leading-snug"
                    }`}
                >
                    {previewOf(quote)}
                </span>
            </span>
            {picture && <img src={picture.url} alt="" className="w-11 h-10 shrink-0 rounded-md object-cover" />}
        </>
    );
};

// No wider than the message makes it, so a short answer to a long message stays small.
const BLOCK = "w-0 min-w-full mb-1.5 px-2.5 py-1.5 flex items-center rounded-lg bg-zinc-100 text-left";

/** On top of an answer. Pressing it goes to the message. */
export const QuoteInMessage = ({ quote, onOpen }: { quote: MessageQuote; onOpen: (messageId: string) => void }) =>
    quote.isDeleted ? (
        <p className={`${BLOCK} gap-1.5 text-[13px] text-zinc-600`}>
            <Trash2 size={15} className="shrink-0" />
            The message was deleted
        </p>
    ) : (
        <button
            type="button"
            onClick={() => onOpen(quote._id)}
            title="Go to this message"
            className={`${BLOCK} gap-2.5 hover:bg-zinc-200 transition-colors cursor-pointer`}
        >
            <Quote quote={quote} />
        </button>
    );
