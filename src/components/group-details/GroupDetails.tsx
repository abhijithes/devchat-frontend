import { ArrowLeft, X } from "lucide-react";
import type { ChatsListType } from "../../types/chat";
import AddPeople from "./AddPeople";
import GroupMembers from "./GroupMembers";
import type { GroupDetailsView } from "./useGroupDetails";

interface GroupDetailsProps {
    chat: ChatsListType;
    view: GroupDetailsView;
    onOpen: (view: GroupDetailsView) => void;
    onBack: () => void;
}

// Without the "centered" class, which would win over "hidden".
const ICON_BUTTON = "size-11 shrink-0 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer";

/** A group's name and members. It fills a phone, and is a column beside the chat on desktop. */
const GroupDetails = ({ chat, view, onOpen, onBack }: GroupDetailsProps) => {
    const isAdding = view === "add";
    return (
        <section
            aria-label="Group details"
            className="fixed inset-0 z-[42] pt-14 bg-white flex flex-col transition-transform duration-300 ease-out starting:translate-x-full motion-reduce:transition-none md:left-auto md:w-90 md:pt-22 md:border-l md:border-zinc-200 md:shadow-xl lg:static lg:z-auto lg:h-full lg:shrink-0 lg:shadow-none"
        >
            <header className={`flex items-center gap-1 px-2.5 py-2 shrink-0 ${isAdding ? "" : "md:pl-5"}`}>
                <button
                    type="button"
                    onClick={onBack}
                    aria-label={isAdding ? "Back to group details" : "Back to the chat"}
                    className={`${ICON_BUTTON} flex ${isAdding ? "" : "md:hidden"}`}
                >
                    <ArrowLeft size={24} />
                </button>
                <h2 className="flex-1 text-[17px] font-semibold">{isAdding ? "Add people" : "Group details"}</h2>
                {!isAdding && (
                    <button
                        type="button"
                        onClick={onBack}
                        aria-label="Close group details"
                        className={`${ICON_BUTTON} hidden md:flex`}
                    >
                        <X size={22} />
                    </button>
                )}
            </header>
            {isAdding ? <AddPeople chat={chat} onDone={onBack} /> : <GroupMembers chat={chat} onAdd={() => onOpen("add")} />}
        </section>
    );
};

export default GroupDetails;
