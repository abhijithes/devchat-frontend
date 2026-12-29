import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { prefersLessMotion } from "../../utils/motion";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import type { useChatMessages } from "./useChatMessages";

// Older messages load twenty at a time, so this ends the search at some point.
const MAX_MESSAGES = 2000;
const HIGHLIGHT_MS = 2500;

/** The link to one message in a chat. */
export const messageLink = (roomId: string, messageId: string) => `/chat/${roomId}?message=${messageId}`;

/**
 * Goes to the message in the address (?message=...), loading older ones until it is there.
 * Answers the id of the message to highlight, for a moment.
 */
export const useJumpToMessage = (roomId: string | undefined, chat: ReturnType<typeof useChatMessages>) => {
    const { id: roomInAddress } = useParams();
    const [params, setParams] = useSearchParams();
    const { showSnackBar } = useSnackBar();
    const [highlightedId, setHighlightedId] = useState<string | null>(null);

    const wanted = params.get("message");
    const { messages, isLoading, isFetchingOlder, hasOlder, hasOlderFailed, loadOlder } = chat;
    // Right after moving to another chat, the messages are still those of the last one.
    const isReady = !!roomId && (roomInAddress ?? roomId) === roomId && !isLoading;

    // Gliding there only makes sense in messages that are already on the screen's page.
    const hadToLoad = useRef(false);

    useEffect(() => {
        if (!wanted) return;
        if (!isReady || isFetchingOlder) {
            hadToLoad.current = true;
            return;
        }

        const isLoaded = messages.some(({ _id }) => _id === wanted);
        if (!isLoaded && hasOlder && !hasOlderFailed && messages.length < MAX_MESSAGES) {
            hadToLoad.current = true;
            loadOlder();
            return;
        }

        if (isLoaded) {
            const behavior = hadToLoad.current || prefersLessMotion() ? "auto" : "smooth";
            document.getElementById(`message-${wanted}`)?.scrollIntoView({ block: "center", behavior });
            setHighlightedId(wanted);
        } else {
            showSnackBar("This message couldn't be found.", "info", 3000);
        }
        hadToLoad.current = false;
        // Done, so loading the page again doesn't jump once more.
        setParams((old) => {
            old.delete("message");
            return old;
        }, { replace: true });
    }, [wanted, isReady, isFetchingOlder, messages, hasOlder, hasOlderFailed, loadOlder, showSnackBar, setParams]);

    useEffect(() => {
        if (!highlightedId) return;
        const timer = setTimeout(() => setHighlightedId(null), HIGHLIGHT_MS);
        return () => clearTimeout(timer);
    }, [highlightedId]);

    return highlightedId;
};
