import { Search } from "lucide-react";
import type { ReactNode } from "react";
import type { ChatsListType } from "../../types/chat";
import { errorMessage } from "../../utils/error-message";
import Spinner from "../loaders/Spinner";
import SearchResult from "./SearchResult";
import type { MessageSearch } from "./useMessageSearch";

const Notice = ({ title, children }: { title: string; children: ReactNode }) => (
    <div className="px-6 py-14 flex flex-col items-center gap-1.5 text-center text-[15px] text-zinc-600">
        <span className="size-14 mb-2 centered rounded-full bg-violet-100 text-violet-700">
            <Search size={24} />
        </span>
        <p className="font-semibold text-base text-black [overflow-wrap:anywhere]">{title}</p>
        {children}
    </div>
);

const BUTTON = "min-h-11 mt-3 px-4.5 rounded-[10px] border border-zinc-400 bg-white text-[15px] font-medium text-black hover:bg-zinc-100 transition-colors cursor-pointer";

const Skeletons = () => (
    <div role="status" aria-label="Searching" className="animate-pulse">
        {["w-2/5 w-11/12", "w-1/4 w-3/4", "w-1/3 w-5/6"].map((widths) => (
            <div key={widths} className="flex gap-3 px-2.5 py-3">
                <div className="size-10 shrink-0 rounded-full bg-zinc-200" />
                <div className="flex-1 space-y-2.5 pt-1">
                    {widths.split(" ").map((width) => (
                        <div key={width} className={`h-3 rounded bg-zinc-200 ${width}`} />
                    ))}
                </div>
            </div>
        ))}
    </div>
);

interface SearchResultsProps {
    search: MessageSearch;
    /** What stands in the field is newer than what was searched for. */
    isWaiting: boolean;
    chats: ChatsListType[];
    /** The name of the open chat */
    chatName: string;
}

/** Below the field: the results, or why there are none. */
const SearchResults = ({ search, isWaiting, chats, chatName }: SearchResultsProps) => {
    const { scope, words, results, hitId, query, show, change } = search;

    if (isWaiting || (words && query.isPending)) return <Skeletons />;
    if (!words) {
        return (
            <Notice title={scope === "chat" ? `Search in ${chatName}` : "Search all your chats"}>
                <p>Words, code, links and file names.</p>
            </Notice>
        );
    }
    if (query.isError && results.length === 0) {
        return (
            <Notice title="The search didn't work">
                <p>{errorMessage(query.error, "Please check your connection.")}</p>
                <button type="button" onClick={() => query.refetch()} className={BUTTON}>
                    Try again
                </button>
            </Notice>
        );
    }
    if (results.length === 0) {
        return (
            <Notice title={`Nothing found for “${words}”`}>
                <p>Try fewer letters or another word.</p>
                {scope === "chat" && (
                    <button type="button" onClick={() => change({ find: "all" })} className={BUTTON}>
                        Search all chats
                    </button>
                )}
            </Notice>
        );
    }

    return (
        <>
            <p role="status" className="px-2.5 pt-1.5 pb-1 text-[13px] text-zinc-500">
                {results.length}
                {query.hasNextPage && "+"} {results.length === 1 && !query.hasNextPage ? "message" : "messages"}
            </p>
            {results.map((message) => (
                <SearchResult
                    key={message._id}
                    message={message}
                    words={words}
                    chat={scope === "all" ? chats.find(({ roomId }) => roomId === message.roomId) : undefined}
                    isOpen={message._id === hitId}
                    onOpen={() => show(message)}
                />
            ))}
            {query.hasNextPage && (
                <div className="flex justify-center pb-2">
                    {query.isFetchingNextPage ? (
                        <div className="py-4">
                            <Spinner />
                        </div>
                    ) : (
                        <button type="button" onClick={() => query.fetchNextPage()} className={BUTTON}>
                            Show older messages
                        </button>
                    )}
                </div>
            )}
        </>
    );
};

export default SearchResults;
