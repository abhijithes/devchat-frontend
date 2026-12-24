import { X } from "lucide-react";
import type { ReactNode } from "react";

interface DialogueBoxProps {
    children: ReactNode;
    onClose: () => void;
    opened?: boolean;
    className?: string;
    heading?: string;
    noPadding?: boolean;
}

export default function DialogueBox({
    onClose,
    opened = true,
    children,
    className = "",
    heading,
    noPadding,
}: DialogueBoxProps) {
    return (
        // A click beside the box closes it. The button does the same for the keyboard.
        <div
            onClick={onClose}
            style={opened ? {} : { display: "none" }}
            className="fixed top-0 left-0 w-full h-screen bg-overlay/30 grid place-items-center z-90"
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={heading}
                onClick={(e) => e.stopPropagation()}
                className={`min-w-[20vw] min-h-[20vh] ${
                    noPadding ? "p-1" : "p-4 pb-5"
                } bg-white rounded shadow-lg border border-zinc-200 relative ${className}`}
            >
                <div className="flex">
                    {heading && <p className="flex-1 mb-2 font-semibold">{heading}</p>}
                    <button
                        type="button"
                        aria-label="Close"
                        onClick={onClose}
                        className="cursor-pointer absolute right-1 top-2"
                    >
                        <X />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}
