import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { useId, useState } from "react";
import type { Message } from "../../constant/messages";
import { useUsersInChat } from "../../contexts/chatListContext";
import { forwardMessage } from "../../services/chat-service";
import type { ChatsListType } from "../../types/chat";
import { chatName } from "../../utils/chatName";
import { errorMessage } from "../../utils/error-message";
import { memberCount } from "../../utils/memberCount";
import { useIsPhone } from "../../utils/useIsPhone";
import CheckOption from "../chats/CheckOption";
import Overlay from "../group-details/Overlay";
import Spinner from "../loaders/Spinner";
import { isPicture } from "../message-task/messageToTask";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import { putMessage } from "./messageCache";
import { previewOf } from "./messagePreview";

// The most that the server takes at once
const MAX_CHATS = 10;

const isPrivate = ({ type }: ChatsListType) => type !== "group";

/** What is about to be forwarded, in two lines at most. */
const Preview = ({ message }: { message: Message }) => {
    const { files = [], messageType } = message;
    const picture = files.find(isPicture);
    return (
        <div className="shrink-0 mx-5 mb-3 px-3 py-2 flex items-center gap-2.5 rounded-lg bg-zinc-100 text-zinc-600">
            <p
                className={`flex-1 min-w-0 line-clamp-2 break-words ${
                    messageType === "code" ? "font-mono text-xs leading-5" : "text-sm"
                }`}
            >
                {previewOf(message)}
            </p>
            {files.length > 1 && <span className="shrink-0 text-[13px]">{files.length} files</span>}
            {picture && <img src={picture.url} alt="" className="w-11 h-10 shrink-0 rounded-md object-cover" />}
        </div>
    );
};

/** Sends a message on to other chats of this person. */
const ForwardDialog = ({ message, onClose }: { message: Message; onClose: () => void }) => {
    const titleId = useId();
    const isPhone = useIsPhone();
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();
    const { usersInChat, isLoadingChats, isChatListError } = useUsersInChat();
    const [searchTerm, setSearchTerm] = useState("");
    const [chosenIds, setChosenIds] = useState<string[]>([]);

    // Nobody can write to someone who removed their account.
    const chats = usersInChat.filter((chat) => chat.roomId !== message.roomId && !(isPrivate(chat) && chat.user.removed));
    // By the ids, so that a chat this person is taken out of meanwhile is no longer chosen.
    const chosen = chats.filter(({ roomId }) => chosenIds.includes(roomId));
    const isFull = chosen.length >= MAX_CHATS;

    const words = searchTerm.trim().toLowerCase();
    const found = chats.filter(
        (chat) => chatName(chat).toLowerCase().includes(words) || (isPrivate(chat) && chat.user.email.toLowerCase().includes(words)),
    );

    const toggle = ({ roomId }: ChatsListType) =>
        setChosenIds((ids) => (ids.includes(roomId) ? ids.filter((id) => id !== roomId) : [...ids, roomId]));

    const { mutate: forward, isPending } = useMutation({
        mutationFn: (to: ChatsListType[]) => forwardMessage(message._id, to.map(({ roomId }) => roomId)),
        onSuccess: (sent, to) => {
            for (const copy of sent) putMessage(queryClient, copy);
            queryClient.invalidateQueries({ queryKey: ["chatList"] });
            const isOne = to.length === 1;
            // Pressing the note about a single chat opens it.
            const path = isOne ? `/chat/${to[0].roomId}` : undefined;
            showSnackBar(`Forwarded to ${isOne ? chatName(to[0]) : `${to.length} chats`}`, "success", 3000, undefined, path);
            onClose();
        },
        onError: (error) =>
            showSnackBar(errorMessage(error, "The message couldn't be forwarded. Please try again."), "error", 3000),
    });

    const actionLabel = () => {
        if (isPending) return "Forwarding...";
        if (chosen.length === 0) return "Forward";
        return `Forward to ${chosen.length === 1 ? chatName(chosen[0]) : `${chosen.length} chats`}`;
    };

    const emptyText = () => {
        if (isChatListError) return "Your chats couldn't be loaded. Please try again.";
        return chats.length === 0 ? "You have no other chats yet." : "No chat matches that search.";
    };

    return (
        <Overlay onClose={onClose} locked={isPending} className="md:items-center md:p-5">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="w-full md:max-w-110 md:h-160 md:max-h-full flex flex-col bg-white md:rounded-2xl shadow-2xl transition-transform duration-200 ease-out starting:translate-y-full md:starting:translate-y-2 motion-reduce:transition-none"
            >
                <header className="shrink-0 flex items-center gap-2 pl-5 pr-3 pt-4 pb-3">
                    <h2 id={titleId} className="flex-1 text-xl font-semibold">
                        Forward to
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isPending}
                        aria-label="Close without forwarding"
                        className="size-11 shrink-0 centered rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                    >
                        <X size={22} />
                    </button>
                </header>

                <Preview message={message} />

                <div className="relative shrink-0 px-5 pb-3">
                    <Search size={18} aria-hidden="true" className="absolute left-8 top-3 text-zinc-500" />
                    <input
                        type="search"
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                        placeholder="Search your chats"
                        aria-label="Search your chats"
                        autoComplete="off"
                        // On a phone, the keyboard would cover the list.
                        autoFocus={!isPhone}
                        className="input-field !pl-10 !py-2.5"
                    />
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3">
                    {isLoadingChats ? (
                        <div className="centered py-10">
                            <Spinner />
                        </div>
                    ) : (
                        found.length === 0 && <p className="px-5 py-10 text-center text-zinc-500">{emptyText()}</p>
                    )}
                    <ul>
                        {found.map((chat) => {
                            const isChosen = chosenIds.includes(chat.roomId);
                            return (
                                <CheckOption
                                    key={chat.roomId}
                                    title={chatName(chat)}
                                    note={isPrivate(chat) ? chat.user.email : memberCount(chat)}
                                    name={isPrivate(chat) ? chat.user.firstName : chatName(chat)}
                                    picture={isPrivate(chat) ? chat.user.profilePicture : undefined}
                                    checked={isChosen}
                                    disabled={isPending || (isFull && !isChosen)}
                                    onToggle={() => toggle(chat)}
                                />
                            );
                        })}
                    </ul>
                </div>

                <div className="shrink-0 px-5 pt-3 pb-5 border-t border-zinc-200">
                    <p className="mb-2.5 text-center text-[13px] text-zinc-500">
                        {isFull
                            ? `You can choose up to ${MAX_CHATS} chats at a time.`
                            : "It will say “Forwarded”, without the first sender's name."}
                    </p>
                    <button
                        type="button"
                        onClick={() => forward(chosen)}
                        disabled={chosen.length === 0 || isPending}
                        className="w-full !py-3 truncate input-grad-btn disabled:opacity-40"
                    >
                        {actionLabel()}
                    </button>
                </div>
            </div>
        </Overlay>
    );
};

export default ForwardDialog;
