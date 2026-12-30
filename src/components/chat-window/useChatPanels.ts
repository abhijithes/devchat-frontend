import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

/**
 * What opens over the chat is part of its address, so the back button of a phone closes it:
 * the form for a new task (?createTask=<message>), an open task (?task=<task>) and the
 * chats to forward to (?forward=<message>).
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
        /** The message that is being forwarded. */
        forwardId: params.get("forward"),
        openTask: (taskId: string) => open(`?task=${taskId}`),
        createTask: (messageId: string) => open(`?createTask=${messageId}`),
        forward: (messageId: string) => open(`?forward=${messageId}`),
        close,
    };
};
