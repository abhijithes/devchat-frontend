import { ArrowLeft, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useUsersInChat } from "../../contexts/chatListContext";
import { fullName } from "../../utils/fullName";
import SearchResults from "./SearchResults";
import { useMessageSearch, type SearchScope } from "./useMessageSearch";

// Long enough to finish a word before asking the server
const WAIT_MS = 300;
const ICON_BUTTON = "size-11 shrink-0 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer";

/**
 * Search in the messages. It fills a phone, and is a column beside the chat on desktop, where
 * it stays while a result is open. A phone shows the result, with SearchSteps on top of it.
 */
const SearchPanel = () => {
    const search = useMessageSearch();
    const { usersInChat, activeChat } = useUsersInChat();
    const { scope, words, hitId, change, end } = search;
    const fieldRef = useRef<HTMLInputElement>(null);

    const [text, setText] = useState(words);
    const wanted = text.trim();
    const changeRef = useRef(change);
    changeRef.current = change;
    useEffect(() => {
        if (wanted === words) return;
        const timer = setTimeout(() => changeRef.current({ q: wanted }), wanted ? WAIT_MS : 0);
        return () => clearTimeout(timer);
    }, [wanted, words]);

    const chatName = activeChat?.type === "private" ? fullName(activeChat.user) : activeChat?.name || "this group";

    const scopeButton = (value: SearchScope, label: string) => (
        <button
            type="button"
            aria-pressed={scope === value}
            onClick={() => change({ find: value })}
            className={`relative flex-1 min-h-9.5 px-2 text-sm font-medium transition-colors cursor-pointer ${
                scope === value ? "text-black" : "text-zinc-600"
            }`}
        >
            {label}
        </button>
    );

    return (
        <section
            aria-label="Search messages"
            onKeyDown={(event) => {
                if (event.key === "Escape") end();
            }}
            className={`fixed inset-0 z-[42] pt-14 bg-white flex flex-col transition-[translate,visibility] duration-300 ease-out starting:translate-x-full motion-reduce:transition-none md:left-auto md:w-90 md:pt-22 md:border-l md:border-zinc-200 md:shadow-xl lg:static lg:z-auto lg:h-full lg:shrink-0 lg:shadow-none ${
                hitId ? "max-md:translate-x-full max-md:invisible" : ""
            }`}
        >
            <div className="shrink-0 flex items-center gap-0.5 py-2 pl-1.5 pr-3.5 md:pl-4 md:pr-2">
                <button type="button" onClick={end} aria-label="Back" className={`${ICON_BUTTON} flex md:hidden`}>
                    <ArrowLeft size={24} />
                </button>
                <label className="flex-1 min-w-0 h-11.5 pl-3.5 pr-1 flex items-center gap-2 rounded-xl bg-zinc-100 text-zinc-600 ring-inset focus-within:ring-1 ring-black transition-shadow">
                    <Search size={18} className="shrink-0" />
                    <input
                        ref={fieldRef}
                        type="search"
                        enterKeyHint="search"
                        autoComplete="off"
                        maxLength={100}
                        autoFocus={!hitId}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        placeholder="Search messages"
                        aria-label="Search messages"
                        className="flex-1 min-w-0 h-full bg-transparent outline-none text-base text-black placeholder:text-zinc-600 appearance-none [&::-webkit-search-cancel-button]:hidden"
                    />
                    {text && (
                        <button
                            type="button"
                            onClick={() => {
                                setText("");
                                fieldRef.current?.focus();
                            }}
                            aria-label="Clear"
                            className="size-9 shrink-0 centered rounded-lg hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    )}
                </label>
                <button type="button" onClick={end} aria-label="Close the search" className={`${ICON_BUTTON} hidden md:flex`}>
                    <X size={22} />
                </button>
            </div>
            {activeChat && (
                <div className="relative shrink-0 mx-4 mb-2 p-1 flex rounded-xl bg-zinc-100">
                    {/* The light part moves to the one that is chosen. */}
                    <span
                        aria-hidden="true"
                        className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-[9px] bg-raised shadow transition-transform duration-200 ease-out motion-reduce:transition-none ${
                            scope === "all" ? "translate-x-full" : ""
                        }`}
                    />
                    {scopeButton("chat", "This chat")}
                    {scopeButton("all", "All chats")}
                </div>
            )}
            <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-5">
                <SearchResults search={search} isWaiting={wanted !== words} chats={usersInChat} chatName={chatName} />
            </div>
        </section>
    );
};

export default SearchPanel;
