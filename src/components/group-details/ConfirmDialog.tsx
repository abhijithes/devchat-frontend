import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import Avatar from "../userIcon/Avatar";

interface ConfirmDialogProps {
    /** Whose picture is shown: the person or the group. */
    name: string;
    picture?: string;
    title: string;
    text: string;
    /** Something that also happens, set apart from the text. */
    note?: string;
    /** The word on the red button. */
    action: string;
    isPending: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

/** Asks before someone is removed from a group or leaves it, and says what it means. */
const ConfirmDialog = ({ name, picture, title, text, note, action, isPending, onCancel, onConfirm }: ConfirmDialogProps) => {
    const titleId = useId();

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !isPending) onCancel();
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [isPending, onCancel]);

    // Outside the panel, so it covers the whole page
    return createPortal(
        <div onClick={() => !isPending && onCancel()} className="fixed inset-0 z-[1000] centered p-5 bg-overlay/50">
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onClick={(event) => event.stopPropagation()}
                className="w-full max-w-93 max-h-full overflow-y-auto p-6 rounded-2xl bg-white shadow-2xl"
            >
                <Avatar name={name} picture={picture} style="size-14 text-xl mb-4" />
                <h3 id={titleId} className="text-[19px] leading-snug font-semibold wrap-anywhere">
                    {title}
                </h3>
                <p className="mt-2 text-[15px] text-zinc-600">{text}</p>
                {note && <p className="mt-3.5 px-3.5 py-3 rounded-lg bg-zinc-100 text-sm text-zinc-800">{note}</p>}
                <div className="flex gap-2.5 mt-5.5">
                    <button
                        type="button"
                        autoFocus
                        onClick={onCancel}
                        disabled={isPending}
                        className="flex-1 !py-2.5 input-grad-btn-invert disabled:opacity-40"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={isPending}
                        className="flex-1 py-2.5 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-40"
                    >
                        {action}
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
};

export default ConfirmDialog;
