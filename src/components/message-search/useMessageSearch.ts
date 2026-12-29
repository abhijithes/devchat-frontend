import { useInfiniteQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { searchMessages } from "../../services/chat-service";
import type { FoundMessage } from "../../types/chat";

/** Where to look: in the open chat, or in all of them. */
export type SearchScope = "chat" | "all";

interface SearchState {
    /** The search was opened from a page of the app, so going back leads there. */
    openedHere?: boolean;
    /** This is a result, and the page before it holds all of them. */
    isResult?: boolean;
}

/**
 * The search is part of the address, so the back button of a phone goes from a message
 * to the results, and from there to the chat: ?find=chat or all, q for the words, and
 * hit for the result that is open.
 */
export const useMessageSearch = () => {
    const { id: roomId } = useParams();
    const [params, setParams] = useSearchParams();
    const { pathname, state } = useLocation() as { pathname: string; state: SearchState | null };
    const navigate = useNavigate();

    const wanted = params.get("find");
    const isOpen = wanted === "chat" || wanted === "all";
    // Without an open chat, there is only one place to look.
    const scope: SearchScope = wanted === "chat" && roomId ? "chat" : "all";
    const words = params.get("q")?.trim() ?? "";
    const hitId = params.get("hit");

    const { data, ...query } = useInfiniteQuery({
        queryKey: ["messageSearch", scope === "chat" ? roomId : "all", words],
        queryFn: ({ pageParam }) => searchMessages(words, scope === "chat" ? roomId : undefined, pageParam),
        initialPageParam: null as string | null,
        getNextPageParam: (page) => page.nextCursor,
        enabled: isOpen && words !== "",
        // Messages come and go, so a search is only good for a moment.
        staleTime: 30_000,
        retry: false,
    });
    const results = data?.pages.flatMap((page) => page.results) ?? [];

    const open = (next: SearchScope) => navigate({ search: `?find=${next}` }, { state: { openedHere: true } });

    const change = ({ find, q }: { find?: SearchScope; q?: string }) =>
        setParams((old) => {
            if (find) old.set("find", find);
            if (q !== undefined) old.set("q", q);
            old.delete("hit");
            return old;
        }, { replace: true, state });

    /** Opens the chat at a result. The results stay behind it. */
    const show = ({ _id, roomId: room }: FoundMessage) => {
        const search = new URLSearchParams({ find: scope, q: words, hit: _id, message: _id });
        navigate(`/chat/${room}?${search}`, {
            replace: !!state?.isResult,
            state: { openedHere: true, isResult: true },
        });
    };

    /** From a result back to all of them */
    const goToResults = () => {
        if (state?.isResult) navigate(-1);
        else change({});
    };

    /** Ends the search. A message that was found stays open. */
    const end = () => {
        if (state?.openedHere && !state.isResult) navigate(-1);
        else navigate(pathname, { replace: true });
    };

    return { isOpen, scope, words, hitId, results, query, open, change, show, goToResults, end };
};

export type MessageSearch = ReturnType<typeof useMessageSearch>;
