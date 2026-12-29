import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

/**
 * The form for a new task (?createTask=<message>) and an open task (?task=<task>) are part
 * of the chat's address, so the back button of a phone closes them.
 */
export const useTaskPanels = () => {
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
        openTask: (taskId: string) => open(`?task=${taskId}`),
        createTask: (messageId: string) => open(`?createTask=${messageId}`),
        close,
    };
};
