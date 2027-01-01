import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

/** The one that was drawn on last. It is looked up, and made if the chat has none. */
export const LATEST_BOARD = "latest";

/**
 * What opens over the chat is part of its address, so the back button of a phone closes it:
 * the form for a new task (?createTask=<message>, or ?addTask=<task that the notes of a call suggest>),
 * an open task (?task=<task>), what was said in a call (?callText=<notes>), the chats to forward to
 * (?forward=<message>) and a whiteboard (?board=<board>, or "latest").
 */
export const useChatPanels = () => {
    const [params] = useSearchParams();
    const { state } = useLocation();
    const navigate = useNavigate();

    const open = (search: string) => navigate({ search }, { state: { openedHere: true } });

    const close = () => {
        if (state?.openedHere) navigate(-1);
        // Opened from a link, so what comes before is another page.
        else navigate({ search: "" }, { replace: true });
    };

    return {
        taskId: params.get("task"),
        /** The message that is being made into a task. */
        messageId: params.get("createTask"),
        /** The task from the notes of a call that is being added to a project. */
        suggestionId: params.get("addTask"),
        /** The notes of the call whose text is open. */
        callTextId: params.get("callText"),
        /** The message that is being forwarded. */
        forwardId: params.get("forward"),
        /** The whiteboard that is open: its id, or LATEST_BOARD. */
        boardId: params.get("board"),
        openBoard: (boardId: string = LATEST_BOARD) => open(`?board=${boardId}`),
        /** Another board in place of this one. Going back leads to the chat, not through all of them. */
        switchBoard: (boardId: string) => navigate({ search: `?board=${boardId}` }, { replace: true, state }),
        openTask: (taskId: string) => open(`?task=${taskId}`),
        createTask: (messageId: string) => open(`?createTask=${messageId}`),
        addTask: (suggestionId: string) => open(`?addTask=${suggestionId}`),
        readCall: (notesId: string) => open(`?callText=${notesId}`),
        forward: (messageId: string) => open(`?forward=${messageId}`),
        close,
    };
};
