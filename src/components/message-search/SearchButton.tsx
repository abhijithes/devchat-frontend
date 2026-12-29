import { Search } from "lucide-react";
import { useMessageSearch } from "./useMessageSearch";

/** In a chat's header */
export const SearchInChatButton = () => {
    const { isOpen, scope, open, end } = useMessageSearch();
    return (
        <button
            type="button"
            onClick={() => (isOpen && scope === "chat" ? end() : open("chat"))}
            aria-label="Search in this chat"
            title="Search in this chat"
            aria-expanded={isOpen}
            className="size-10 shrink-0 centered rounded-full text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 aria-expanded:bg-zinc-200 aria-expanded:text-zinc-900 transition-colors cursor-pointer"
        >
            <Search size={20} />
        </button>
    );
};

/** Above the chat list. It looks like a field, and opens the real one. */
export const SearchAllButton = ({ isNarrow = false, className = "" }: { isNarrow?: boolean; className?: string }) => {
    const { open } = useMessageSearch();
    return (
        <button
            type="button"
            onClick={() => open("all")}
            aria-label="Search all chats"
            title={isNarrow ? "Search all chats" : undefined}
            className={`shrink-0 flex items-center text-zinc-600 bg-zinc-100 hover:bg-zinc-200 transition-colors cursor-pointer ${
                isNarrow ? "size-14 justify-center rounded-full" : "min-h-11 px-3.5 gap-2.5 rounded-xl text-[15px]"
            } ${className}`}
        >
            <Search size={isNarrow ? 22 : 18} />
            {!isNarrow && "Search all chats"}
        </button>
    );
};
