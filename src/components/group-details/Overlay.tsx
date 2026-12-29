import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface OverlayProps {
    onClose: () => void;
    /** While something is being saved, it can't be closed. */
    locked?: boolean;
    /** Where the content stands. */
    className?: string;
    children: ReactNode;
}

/** Dims the whole page behind a question or a menu. A press beside it or Escape closes it. */
const Overlay = ({ onClose, locked = false, className = "", children }: OverlayProps) => {
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !locked) onClose();
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [locked, onClose]);

    return createPortal(
        <div
            onClick={(event) => {
                if (event.target === event.currentTarget && !locked) onClose();
            }}
            className={`fixed inset-0 z-[1000] flex justify-center bg-overlay/50 ${className}`}
        >
            {children}
        </div>,
        document.body,
    );
};

export default Overlay;
