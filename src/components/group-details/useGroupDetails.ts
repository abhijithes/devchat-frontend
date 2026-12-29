import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

/** What the panel shows: the group with its members, or the people to add. */
export type GroupDetailsView = "members" | "add";

/**
 * The panel is part of the address (?details=members), so the back button of a
 * phone goes back to the chat.
 */
export const useGroupDetails = () => {
    const [params] = useSearchParams();
    const { state } = useLocation();
    const navigate = useNavigate();

    const wanted = params.get("details");
    const view: GroupDetailsView | null = wanted === "members" || wanted === "add" ? wanted : null;

    const open = (next: GroupDetailsView) => navigate({ search: `?details=${next}` }, { state: { openedHere: true } });

    /** From the people to add to the group, and from the group to the chat. */
    const goBack = () => {
        if (state?.openedHere) navigate(-1);
        // Opened from a link, so what comes before is another page.
        else navigate({ search: view === "add" ? "?details=members" : "" }, { replace: true });
    };

    return { view, open, goBack };
};
