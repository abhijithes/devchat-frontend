import { useId } from "react";
import Avatar from "../userIcon/Avatar";
import Overlay from "./Overlay";

interface ConfirmDialogProps {
    /** Whose picture is shown: the person or the group. */
    name: string;
    picture?: string;
    title: string;
    text: string;
    /** Something that also happens, set apart from the text. */
    note?: string;
    /** The word on the button that does it. */
    action: string;
    /** For something that takes nothing away. Otherwise the button is red. */
    isHarmless?: boolean;
    isPending: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

/** Asks before a change to a group, and says what it means. */
const ConfirmDialog = ({ name, picture, title, text, note, action, isHarmless, isPending, onCancel, onConfirm }: ConfirmDialogProps) => {
    const titleId = useId();
    return (
        <Overlay onClose={onCancel} locked={isPending} className="items-center p-5">
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={titleId}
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
                        className={`flex-1 disabled:opacity-40 ${
                            isHarmless
                                ? "!py-2.5 input-grad-btn"
                                : "py-2.5 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer"
                        }`}
                    >
                        {action}
                    </button>
                </div>
            </div>
        </Overlay>
    );
};

export default ConfirmDialog;
