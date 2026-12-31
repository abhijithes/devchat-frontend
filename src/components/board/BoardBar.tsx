import type { ChatsListType } from "../../types/chat";
import { chatPeople } from "../../utils/chatPeople";
import { listNames } from "../../utils/listNames";
import { getUserPublicInfo } from "../../utils/token";
import { useChatPanels } from "../chat-window/useChatPanels";
import Avatar from "../userIcon/Avatar";
import { useBoards } from "./useBoards";

const MAX_PICTURES = 3;

/** On top of the chat while others are on one of its whiteboards. */
const BoardBar = ({ chat }: { chat: ChatsListType }) => {
    const { data: boards } = useBoards(chat.roomId);
    const { openBoard } = useChatPanels();
    const myId = getUserPublicInfo()?.id;

    // The one with the most people, if there are several
    const others = ({ people }: { people: string[] }) => chatPeople(chat).filter(({ _id }) => _id !== myId && people.includes(_id));
    const [board] = boards?.filter((board) => others(board).length > 0).sort((a, b) => others(b).length - others(a).length) ?? [];
    if (!board) return null;
    const people = others(board);

    return (
        <div className="shrink-0 flex items-center gap-3 mt-2 mx-2 md:mx-0 px-3 py-2 rounded-xl bg-violet-100 text-violet-900 animate-rise-in">
            <div aria-hidden="true" className="flex -space-x-2">
                {people.slice(0, MAX_PICTURES).map((person) => (
                    <Avatar key={person._id} name={person.firstName} picture={person.profilePicture} style="w-8 h-8 text-sm" />
                ))}
            </div>
            <p className="flex-1 min-w-0 text-sm">
                <span className="block font-medium">On the whiteboard</span>
                <span className="block text-xs truncate">{listNames(people.map(({ firstName }) => firstName))}</span>
            </p>
            <button
                type="button"
                onClick={() => openBoard(board._id)}
                className="shrink-0 px-4 min-h-10 rounded-full bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors cursor-pointer"
            >
                Join
            </button>
        </div>
    );
};

export default BoardBar;
