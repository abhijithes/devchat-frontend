import { Presentation } from "lucide-react";
import { useChatPanels } from "../chat-window/useChatPanels";

/** Opens the whiteboard of the chat. */
const BoardButton = () => {
    const { openBoard } = useChatPanels();
    return (
        <button
            type="button"
            onClick={() => openBoard()}
            aria-label="Open the whiteboard"
            title="Whiteboard"
            className="size-10 shrink-0 centered rounded-full text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 transition-colors cursor-pointer"
        >
            <Presentation size={20} />
        </button>
    );
};

export default BoardButton;
