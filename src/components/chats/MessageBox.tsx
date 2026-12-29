import { ChevronDown, Copy, Info, MessageSquareCode, Pencil, SquareCheck, Trash2 } from "lucide-react";
import { AiIcon } from "../../constant/icons";
import type { Message } from "../../constant/messages";
import UserIcon from "../userIcon/usericon";
import { MessageMenu, type MenuItem } from "../chat-window/MessageMenu";
import { useLongPress } from "../chat-window/useLongPress";
import { useRef, useState } from "react";
import ReadMore from "./ReadMore";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import DeleteConfirmation from "../Conformation/DeleteConformation";
import { useDeleteMessage } from "../chat-window/useMessageActions";
import { Done, DoneAll } from "@mui/icons-material";
import AttachmentBox from "./AttachmentBox";
import CodeMessage from "./CodeMessage";
import DialogueBox from "../dailogue-box/dialogueBox";
import AiMessageDialog from "./AiMessageDialog";
import TaskTag from "../message-task/TaskTag";

interface MessageBoxProps {
    message: Message;
    align: "right" | "left";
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
    const { showSnackBar } = useSnackBar();
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isAiDialogOpen, setIsAiDialogOpen] = useState(false);
    const { mutate: deleteMessage, isPending: isDeleting } = useDeleteMessage();

    const handleCopy = () => {
        navigator.clipboard.writeText(text);
        showSnackBar("Message Copied!", "info", 2000);
    };
    const openDeleteModel = () => setIsDeleteOpen(true);
    const closeDeleteModel = () => setIsDeleteOpen(false);

    const openAiDialog = () => {
        setIsAiDialogOpen(true);
    };
    const closeAiDialog = () => {
        setIsAiDialogOpen(false);
    };
    const confirmDelete = () => {
        deleteMessage({ id: message._id, roomId: message.roomId });
        closeDeleteModel();
    };

    const [menuAnchor, setMenuAnchor] = useState<DOMRect | null>(null);
    const arrowRef = useRef<HTMLButtonElement>(null);
    const openMenu = () => setMenuAnchor(arrowRef.current?.getBoundingClientRect() ?? null);
    const holdToOpen = useLongPress(openMenu);

    const { task } = message;
    const openableTask = task?.id;
    const isOwn = align === "right" && !message.state;
    const menuItems: MenuItem[] = [];
    if (openableTask) {
        menuItems.push({ label: "Open task", icon: SquareCheck, look: "main", onPress: () => onOpenTask(openableTask) });
    } else if (!task && !message.state && canCreateTasks) {
        menuItems.push({ label: "Create task", icon: SquareCheck, look: "main", onPress: () => onCreateTask(message) });
    }
    if (isOwn) menuItems.push({ label: "Message Info", icon: Info, onPress: () => {} });
    if (text) menuItems.push({ label: "Copy", icon: Copy, onPress: handleCopy });
    if (isOwn) {
        menuItems.push(
            { label: "Edit", icon: Pencil, onPress: () => onEditMessage(message) },
            { label: "Delete", icon: Trash2, look: "danger", onPress: openDeleteModel },
        );
    }

    function getMessageStatus() {
        if (message.state) return message.state === "failed" ? "not sent" : "sending";
        if (message.readby?.length) return "seen";
        else return "delivered";
    }

    return (
        <div
            className={`w-full mb-2 lg:mb-4 flex gap-2 ${align === "right" ? "flex-row-reverse" : ""}`}
        >
            {showAvatar && message.senderId ? (
                <UserIcon user={message.senderId} style={`w-7 h-7`} />
            ) : (
                <div className="w-8 h-8" />
            )}
            <div className={`relative group`}>
                {menuItems.length > 0 && (
                    <button
                        ref={arrowRef}
                        type="button"
                        aria-label="Message options"
                        aria-haspopup="menu"
                        aria-expanded={menuAnchor !== null}
                        onClick={openMenu}
                        className={`absolute top-0 right-0 size-6 pointer-coarse:size-9 centered bg-blue-50 hover:bg-white rounded-bl-lg group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-300 z-40 cursor-pointer ${
                            menuAnchor ? "opacity-100" : "opacity-0"
                        }`}
                    >
                        <ChevronDown />
                    </button>
                )}
                {menuAnchor && (
                    <MessageMenu
                        items={menuItems}
                        anchor={menuAnchor}
                        sender={message.senderId}
                        preview={text || (message.messageType === "voice" ? "Voice message" : "File")}
                        onClose={() => setMenuAnchor(null)}
                    />
                )}
                <div
                    {...holdToOpen}
                    // A phone has no hover, so a tap puts the focus here and shows the arrow.
                    tabIndex={-1}
                    className={`outline-none pointer-coarse:select-none [-webkit-touch-callout:none] ${isHighlighted ? "ring-3 ring-violet-600" : ""} bg-white p-1 flex md:gap-1 lg:gap-3 flex-col rounded-lg md:rounded-2xl hover:bg-zinc-200 transition-[box-shadow] duration-500 max-w-66 md:max-w-100 lg:max-w-150 ${align === "right" ? (showAvatar ? "rounded-tr-none md:rounded-tr-none chat-message-before-element-2" : "rounded-tr-none md:rounded-tr-none") : showAvatar ? "rounded-tl-none md:rounded-tl-none chat-message-before-element" : "rounded-tl-none md:rounded-tl-none"}`}
                >
                    <div className="message break-words overflow-hidden">
                        <AttachmentBox files={message.files} />
                        {message.messageType === "voice" ? null : message.messageType === "text" ? (
                            <ReadMore text={text} limit={800} />
                        ) : (
                            <CodeMessage content={text} />
                        )}
                        {/* Time & read receipts float right, text wraps around */}
                        <span className="float-right flex items-center gap-0.5 text-[10px] text-gray-500 select-none ml-2 mt-1">
                            {align == "right" && (
                                <>
                                    <span
                                        className={`${message.state ? "" : "opacity-0 md:opacity-100"} ${getMessageStatus() == "seen" ? "text-green-500" : "text-gray-500"}`}
                                    >
                                        {getMessageStatus()}
                                    </span>
                                    <span className="text-sm">
                                        {message.state ? null : getMessageStatus() === "seen" ? (
                                            <DoneAll fontSize="inherit" className="text-green-500" />
                                        ) : (
                                            <Done fontSize="inherit" className="text-gray-400" />
                                        )}
                                    </span>
                                </>
                            )}
                            <span className="ml-0.5">
                                {message.isEdited && "Edited "}
                                {new Date(message.createdAt).toLocaleString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                })}
                            </span>
                        </span>
                    </div>
                </div>
                {task && <TaskTag task={task} align={align} onOpen={onOpenTask} />}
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
                <div
                    className={`w-max h-max bg-white mt-2 px-2 md:px-5 py-0 md:py-2 rounded-2xl flex items-center space-x-2 ${message.messageType === "code" ? "block" : "hidden"}`}
                >
                    <div className="icon-hover ">
                        <MessageSquareCode />
                    </div>
                    <button
                        type="button"
                        className="icon-hover"
                        onClick={openAiDialog}
                        aria-label="Open AI message preview"
                    >
                        <img src={AiIcon} alt="AI Icon" className="w-7 h-7 block " />
                    </button>
                </div>
                <DialogueBox
                    opened={isAiDialogOpen}
                    onClose={closeAiDialog}
                    className="h-[88vh] w-[95vw] max-w-5xl overflow-hidden rounded-[28px] border-0 shadow-[0_30px_90px_rgba(15,23,42,0.2)]"
                    noPadding
                >
                    <AiMessageDialog
                        opened={isAiDialogOpen}
                        messageContent={text}
                        messageId={message._id}
                        roomId={message.roomId}
                    />
                </DialogueBox>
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
    );
};

export default MessageBox;
