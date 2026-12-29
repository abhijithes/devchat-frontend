import { ArrowLeft, ChevronDown, ChevronUp, X } from "lucide-react";
import type { MessageSearch } from "./useMessageSearch";

const BUTTON = "size-11 shrink-0 centered rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer";

/** On a phone, in place of the chat's name while a result is open: to the results, and from one to the next. */
const SearchSteps = ({ search }: { search: MessageSearch }) => {
    const { words, results, hitId, query, show, goToResults, end } = search;
    const index = results.findIndex(({ _id }) => _id === hitId);
    const isLast = index === results.length - 1;

    const goToOlder = async () => {
        if (!isLast) return show(results[index + 1]);
        const { data } = await query.fetchNextPage();
        const next = data?.pages.flatMap((page) => page.results)[index + 1];
        if (next) show(next);
    };

    return (
        <div className="md:hidden flex items-center gap-0.5 border-b border-zinc-300 px-1 py-2.5">
            <button type="button" onClick={goToResults} aria-label="Back to the results" className={BUTTON}>
                <ArrowLeft size={24} />
            </button>
            <div className="flex-1 min-w-0 pl-1">
                <p className="truncate font-medium leading-snug">{words}</p>
                <p role="status" className="text-sm leading-snug text-zinc-500">
                    {index < 0 ? "Searching" : `${index + 1} of ${results.length}${query.hasNextPage ? "+" : ""}`}
                </p>
            </div>
            <button
                type="button"
                onClick={goToOlder}
                disabled={index < 0 || query.isFetchingNextPage || (isLast && !query.hasNextPage)}
                aria-label="Older result"
                className={BUTTON}
            >
                <ChevronUp size={24} />
            </button>
            <button
                type="button"
                onClick={() => show(results[index - 1])}
                disabled={index <= 0}
                aria-label="Newer result"
                className={BUTTON}
            >
                <ChevronDown size={24} />
            </button>
            <button type="button" onClick={end} aria-label="End the search" className={BUTTON}>
                <X size={22} />
            </button>
        </div>
    );
};

export default SearchSteps;
