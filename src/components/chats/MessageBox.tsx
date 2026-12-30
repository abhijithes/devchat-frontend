import { ChevronDown, Copy, Forward, Pencil, Reply, SquareCheck, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import type { Message } from "../../constant/messages";
import { namesIn } from "../../utils/mentions";
import { getMyId } from "../../utils/token";
import { useIsPhone } from "../../utils/useIsPhone";
import type { PickedEmoji } from "../chat-window/landEmoji";
import { MessageMenu, type MenuItem } from "../chat-window/MessageMenu";
import { previewOf } from "../chat-window/messagePreview";
import { useDeleteMessage, useReact } from "../chat-window/useMessageActions";
import { useMessageTouch } from "../chat-window/useMessageTouch";
import GithubCard from "../github-cards/GithubCard";
import { findGithubLink, withoutLink } from "../github-cards/githubLink";
import DeleteConfirmation from "../Conformation/DeleteConformation";
import TaskTag from "../message-task/TaskTag";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import UserIcon from "../userIcon/usericon";
import AttachmentBox from "./AttachmentBox";
import CodeActions from "./CodeActions";
import CodeMessage from "./CodeMessage";
import MessageTime from "./MessageTime";
import MessageToolbar from "./MessageToolbar";
import { QuoteInMessage } from "./Quote";
import Reactions from "./Reactions";
import ReadMore from "./ReadMore";

interface MessageBoxProps {
    message: Message;
    align: "right" | "left";
    isGroup: boolean;
    onReply: (msg: Message) => void;
    onForward: (msg: Message) => void;
    /** Goes to another message of this chat. */
    onOpenMessage: (messageId: string) => void;
    onEditMessage: (msg: Message) => void;
    onRetry: (msg: Message) => void;
    onDiscard: (msg: Message) => void;
    /** Whether this person may create tasks in any project. */
    canCreateTasks: boolean;
    onCreateTask: (msg: Message) => void;
    onOpenTask: (taskId: string) => void;
    isHighlighted?: boolean;
    showAvatar?: boolean;
}

const MessageBox: React.FC<MessageBoxProps> = ({
    message,
    align,
    isGroup,
    onReply,
    onForward,
    onOpenMessage,
    onEditMessage,
    onRetry,
    onDiscard,
    canCreateTasks,
    onCreateTask,
    onOpenTask,
    isHighlighted = false,
    showAvatar = true,
}) => {
    const text = message.text ?? "";
    // The first link to a pull request or an issue gets a card.
    const link = message.messageType === "text" ? findGithubLink(text) : null;
    const words = link ? withoutLink(text, link) : text;
    const { showSnackBar } = useSnackBar();
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const { mutate: deleteMessage, isPending: isDeleting } = useDeleteMessage();

    const handleCopy = () => {
        navigator.clipboard.writeText(text);
        showSnackBar("Message Copied!", "info", 2000);
    };
    const openDeleteModel = () => setIsDeleteOpen(true);
    const closeDeleteModel = () => setIsDeleteOpen(false);

    const confirmDelete = () => {
        deleteMessage({ id: message._id, roomId: message.roomId });
        closeDeleteModel();
    };

    const isPhone = useIsPhone();
    const bubbleRef = useRef<HTMLDivElement>(null);
    const [menu, setMenu] = useState<{ part: "actions" | "emojis"; anchor: DOMRect } | null>(null);
    const openMenu = () => {
        if (bubbleRef.current) setMenu({ part: "actions", anchor: bubbleRef.current.getBoundingClientRect() });
    };

    // Until the server has the message, there is nothing to answer or react to.
    const isSaved = !message.state;
    const { mutate: react } = useReact();
    const [picked, setPicked] = useState<PickedEmoji | null>(null);
    const reactions = message.reactions ?? [];
    const mine = reactions.find(({ user }) => user?._id === getMyId())?.emoji;
    const saveReaction = (emoji: string | null) => react({ id: message._id, roomId: message.roomId, emoji });
    const pickEmoji = (choice: PickedEmoji) => {
        const isTakenBack = choice.emoji === mine;
        setPicked(isTakenBack ? null : choice);
        saveReaction(isTakenBack ? null : choice.emoji);
    };

    const reply = isSaved ? () => onReply(message) : undefined;
    // Only where the arrow for it is behind the message
    const touch = useMessageTouch(openMenu, isPhone ? reply : undefined);

    const { task } = message;
    const openableTask = task?.id;
    const isOwn = align === "right" && isSaved;
    const menuItems: MenuItem[] = [];
    if (reply) menuItems.push({ label: "Reply", icon: Reply, onPress: reply });
    if (isSaved) menuItems.push({ label: "Forward", icon: Forward, onPress: () => onForward(message) });
    if (openableTask) {
        menuItems.push({ label: "Open task", icon: SquareCheck, look: "main", onPress: () => onOpenTask(openableTask) });
    } else if (!task && isSaved && canCreateTasks) {
        menuItems.push({ label: "Create task", icon: SquareCheck, look: "main", onPress: () => onCreateTask(message) });
    }
    if (text) menuItems.push({ label: "Copy", icon: Copy, onPress: handleCopy });
    // The server doesn't change what says "Forwarded".
    if (isOwn && !message.isForwarded) menuItems.push({ label: "Edit", icon: Pencil, onPress: () => onEditMessage(message) });
    if (isOwn) menuItems.push({ label: "Delete", icon: Trash2, look: "danger", onPress: openDeleteModel });

    const time = <MessageTime message={message} isMine={align === "right"} />;

    return (
        <div className="relative">
            {/* Comes out from behind the message when it is swiped */}
            <span
                ref={touch.iconRef}
                aria-hidden="true"
                className="absolute left-1 top-1/2 -mt-5.5 size-9 centered rounded-full opacity-0 bg-violet-100 text-violet-700 data-far:bg-violet-700 data-far:text-white transition-colors"
            >
                <Reply size={18} />
            </span>
            <div
                ref={touch.rowRef}
                className={`w-full mb-2 lg:mb-4 flex gap-2 ${align === "right" ? "flex-row-reverse" : ""}`}
            >
                {showAvatar && message.senderId ? (
                    <UserIcon user={message.senderId} style={`w-7 h-7`} />
                ) : (
                    // As wide as the picture, so all messages of a person start at the same line
                    <div className="w-7 shrink-0" />
                )}
                {/* On a wide screen, the buttons stand beside the message, so it leaves room for them. */}
                <div className="relative group min-w-0 md:max-w-[calc(100%-9.5rem)]">
                    {isPhone && menuItems.length > 0 && (
                        <button
                            type="button"
                            aria-label="Message options"
                            aria-haspopup="menu"
                            aria-expanded={menu !== null}
                            onClick={openMenu}
                            className={`absolute top-0 right-0 size-6 pointer-coarse:size-9 centered bg-violet-50 text-violet-700 rounded-bl-lg group-focus-within:opacity-100 transition-opacity duration-300 z-20 cursor-pointer ${
                                menu ? "opacity-100" : "opacity-0"
                            }`}
                        >
                            <ChevronDown />
                        </button>
                    )}
                    {!isPhone && menuItems.length > 0 && (
                        <MessageToolbar
                            align={align}
                            open={menu?.part}
                            onOpen={(part, anchor) => setMenu({ part, anchor })}
                            onReply={reply}
                        />
                    )}
                    {menu && (
                        <MessageMenu
                            part={menu.part}
                            items={menuItems}
                            reaction={isSaved ? { mine, onPick: pickEmoji } : undefined}
                            anchor={menu.anchor}
                            align={align}
                            sender={message.senderId}
                            preview={previewOf(message)}
                            onClose={() => setMenu(null)}
                        />
                    )}
                    <div
                        ref={bubbleRef}
                        {...touch.handlers}
                        // A phone has no hover, so a tap puts the focus here and shows the arrow.
                        tabIndex={-1}
                        className={`outline-none touch-pan-y pointer-coarse:select-none [-webkit-touch-callout:none] ${isHighlighted ? "ring-3 ring-violet-600" : ""} bg-white p-1 flex md:gap-1 lg:gap-3 flex-col rounded-lg md:rounded-2xl hover:bg-zinc-200 transition-[box-shadow] duration-500 max-w-[78vw] md:max-w-100 lg:max-w-150 ${link ? "min-w-61 md:min-w-90" : message.replyTo ? "min-w-52" : ""} ${align === "right" ? (showAvatar ? "rounded-tr-none md:rounded-tr-none chat-message-before-element-2" : "rounded-tr-none md:rounded-tr-none") : showAvatar ? "rounded-tl-none md:rounded-tl-none chat-message-before-element" : "rounded-tl-none md:rounded-tl-none"}`}
                    >
                        <div className="message break-words overflow-hidden">
                            {message.isForwarded && (
                                <p className="flex items-center gap-1.5 px-1 md:px-3 pt-1 pb-0.5 text-[13px] text-zinc-600">
                                    <Forward size={15} className="shrink-0" />
                                    Forwarded
                                </p>
                            )}
                            {message.replyTo && <QuoteInMessage quote={message.replyTo} onOpen={onOpenMessage} />}
                            <AttachmentBox files={message.files} />
                            {message.messageType === "code" && <CodeMessage content={text} />}
                            {message.messageType === "text" && (words || !link) && (
                                <div className="pl-1 md:pl-3 pt-1">
                                    <ReadMore text={words} limit={800} names={namesIn(message, getMyId())} />
                                    {/* At the end of the last line, when there is room */}
                                    {!link && time}
                                </div>
                            )}
                            {link && <GithubCard link={link} />}
                            {(link || message.messageType !== "text") && time}
                        </div>
                    </div>
                    <Reactions
                        reactions={reactions}
                        align={align}
                        isGroup={isGroup}
                        picked={picked}
                        onLanded={() => setPicked(null)}
                        onReact={saveReaction}
                    >
                        {task && <TaskTag task={task} onOpen={onOpenTask} />}
                    </Reactions>
                    {message.state === "failed" && (
                        <div role="alert" className="mt-1 text-xs text-right text-red-600">
                            {message.failure}
                            <button type="button" onClick={() => onRetry(message)} className="ml-3 font-semibold underline">
                                Try again
                            </button>
                            <button type="button" onClick={() => onDiscard(message)} className="ml-3 font-semibold underline">
                                Remove
                            </button>
                        </div>
                    )}
                    {message.messageType === "code" && <CodeActions message={message} />}
                </div>
                {isDeleteOpen && (
                    <DeleteConfirmation
                        message="Are you sure to delete Message?"
                        onCancel={closeDeleteModel}
                        onConfirm={confirmDelete}
                        isDeleting={isDeleting}
                    />
                )}
            </div>
        </div>
    );
};

export default MessageBox;
