import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { createBoard, deleteBoard, renameBoard } from "../../services/board-service";
import type { Board } from "../../types/board";
import type { ChatsListType } from "../../types/chat";
import { errorMessage } from "../../utils/error-message";
import { shortAgo } from "../../utils/shortAgo";
import { getMyId } from "../../utils/token";
import ConfirmDialog from "../group-details/ConfirmDialog";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import { boardLink } from "./boardLink";
import { boardsKey, useBoards } from "./useBoards";

const ITEM =
    "w-full min-h-11 flex items-center gap-3 px-3 rounded-lg text-left text-sm hover:bg-zinc-100 transition-colors cursor-pointer disabled:opacity-40";

const MAX_NAME = 80;

const RenameForm = ({ board, onDone }: { board: Board; onDone: () => void }) => {
    const { showSnackBar } = useSnackBar();
    const queryClient = useQueryClient();
    const [name, setName] = useState(board.name);
    const { mutate: rename, isPending } = useMutation({
        mutationFn: () => renameBoard(board._id, name.trim()),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: boardsKey(board.roomId) });
            onDone();
        },
        onError: (error) => showSnackBar(errorMessage(error, "The name couldn't be changed. Please try again."), "error", 3000),
    });

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (name.trim() === board.name) onDone();
        else if (name.trim()) rename();
    };

    return (
        <form onSubmit={handleSubmit} className="flex items-center gap-2 p-1">
            <input
                autoFocus
                autoComplete="off"
                aria-label="Name of the board"
                maxLength={MAX_NAME}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="input-field min-w-0"
            />
            <button type="submit" disabled={isPending || !name.trim()} aria-label="Save the name" className="input-grad-btn !min-w-11 centered disabled:opacity-40">
                <Check size={18} />
            </button>
        </form>
    );
};

interface BoardMenuProps {
    chat: ChatsListType;
    boardId: string;
    /** Below the name: who is there, or that the connection is lost. */
    status: string;
    onSwitch: (boardId: string) => void;
    /** Missing where nobody would read it. */
    onSend?: (text: string) => void;
}

/** The name of the board. It opens the other boards of the chat, and what can be done with this one. */
const BoardMenu = ({ chat, boardId, status, onSwitch, onSend }: BoardMenuProps) => {
    const { showSnackBar } = useSnackBar();
    const queryClient = useQueryClient();
    const { data: boards } = useBoards(chat.roomId);
    const board = boards?.find(({ _id }) => _id === boardId);

    const [isOpen, setIsOpen] = useState(false);
    const [isRenaming, setIsRenaming] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const close = () => {
        setIsOpen(false);
        setIsRenaming(false);
    };

    const { mutate: create, isPending: isCreating } = useMutation({
        mutationFn: () => createBoard(chat.roomId),
        onSuccess: ({ _id }) => {
            queryClient.invalidateQueries({ queryKey: boardsKey(chat.roomId) });
            close();
            onSwitch(_id);
        },
        onError: (error) => showSnackBar(errorMessage(error, "The board couldn't be made. Please try again."), "error", 4000),
    });

    // The server then closes it for everyone who has it open, and so for this person too.
    const { mutate: remove, isPending: isRemoving } = useMutation({
        mutationFn: () => deleteBoard(boardId),
        onSettled: () => setIsDeleting(false),
        onError: (error) => showSnackBar(errorMessage(error, "The board couldn't be deleted. Please try again."), "error", 4000),
    });

    const myId = getMyId();
    const canDelete = chat.type !== "group" || board?.createdBy === myId || !!chat.admins?.some((id) => id === myId);

    const sendLink = () => {
        onSend?.(`Whiteboard "${board?.name ?? "Board"}": ${boardLink(chat.roomId, boardId)}`);
        showSnackBar("The link is in the chat now", "info", 3000);
        close();
    };

    return (
        <div
            className="relative flex-1 min-w-0"
            onKeyDown={(event) => {
                if (event.key === "Escape" && isOpen) close();
            }}
        >
            <button
                type="button"
                onClick={() => (isOpen ? close() : setIsOpen(true))}
                aria-expanded={isOpen}
                aria-label={`${board?.name ?? "Whiteboard"}: other boards and options`}
                className="max-w-full flex items-center gap-1.5 px-2 py-1 rounded-xl text-left hover:bg-zinc-100 aria-expanded:bg-zinc-100 transition-colors cursor-pointer"
            >
                <span className="min-w-0">
                    <span className="block truncate text-base leading-tight font-medium text-zinc-900">{board?.name ?? "Whiteboard"}</span>
                    <span role="status" className="block truncate text-xs text-zinc-500">
                        {status}
                    </span>
                </span>
                <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-zinc-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>

            {/* A press beside the menu closes it. The board underneath doesn't pass every touch on. */}
            {isOpen && <div aria-hidden="true" onClick={close} className="fixed inset-0 z-10" />}
            {isOpen && (
                <div className="absolute z-20 top-full left-0 mt-1.5 w-72 max-w-[calc(100vw-1.5rem)] p-1.5 rounded-2xl border border-zinc-200 bg-white shadow-xl animate-rise-in">
                    {isRenaming && board ? (
                        <RenameForm board={board} onDone={close} />
                    ) : (
                        <>
                            <ul aria-label="Boards of this chat" className="max-h-[40vh] overflow-y-auto">
                                {boards?.map(({ _id, name, updatedAt, people }) => (
                                    <li key={_id}>
                                        <button
                                            type="button"
                                            aria-current={_id === boardId}
                                            onClick={() => {
                                                close();
                                                if (_id !== boardId) onSwitch(_id);
                                            }}
                                            className={`${ITEM} aria-[current=true]:bg-violet-100 aria-[current=true]:text-violet-700`}
                                        >
                                            <span className="flex-1 min-w-0 truncate font-medium">{name}</span>
                                            <span className="shrink-0 text-xs text-zinc-500">
                                                {_id === boardId ? "Open" : people.length > 0 ? `${people.length} there now` : shortAgo(updatedAt)}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                            <div className="mt-1.5 pt-1.5 border-t border-zinc-200">
                                <button type="button" onClick={() => create()} disabled={isCreating} className={ITEM}>
                                    <Plus size={18} className="text-zinc-500" /> New board
                                </button>
                                {onSend && (
                                    <button type="button" onClick={sendLink} className={ITEM}>
                                        <Send size={17} className="text-zinc-500" /> Send link to the chat
                                    </button>
                                )}
                                <button type="button" onClick={() => setIsRenaming(true)} disabled={!board} className={ITEM}>
                                    <Pencil size={17} className="text-zinc-500" /> Rename
                                </button>
                                {canDelete && (
                                    <button
                                        type="button"
                                        disabled={!board}
                                        onClick={() => {
                                            close();
                                            setIsDeleting(true);
                                        }}
                                        className={`${ITEM} text-red-600`}
                                    >
                                        <Trash2 size={17} /> Delete
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </div>
            )}

            {isDeleting && board && (
                <ConfirmDialog
                    name={board.name}
                    title={`Delete "${board.name}"?`}
                    text="Everything on it is gone for everyone in this chat. This can't be undone."
                    action={isRemoving ? "Deleting..." : "Delete"}
                    isPending={isRemoving}
                    onCancel={() => setIsDeleting(false)}
                    onConfirm={() => remove()}
                />
            )}
        </div>
    );
};

export default BoardMenu;
