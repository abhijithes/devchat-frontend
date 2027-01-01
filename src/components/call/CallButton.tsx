import type { ReactNode } from "react";

const TONES = {
    red: "bg-red-500 text-white group-hover:bg-red-600",
    green: "bg-green-500 text-white group-hover:bg-green-600",
    plain: "bg-zinc-100 text-zinc-700 group-hover:bg-zinc-200",
    /** Something is going on that everyone should know about. */
    violet: "bg-violet-600 text-white group-hover:bg-violet-700",
    /** Something is switched off, like the microphone. */
    dark: "bg-zinc-800 text-white group-hover:bg-zinc-700",
};

interface CallButtonProps {
    /** What it does, for screen readers. */
    name: string;
    /** The word below it. */
    label: string;
    tone: keyof typeof TONES;
    onClick: () => void;
    children: ReactNode;
}

/** A round button on the call screen, with a word below it. */
const CallButton = ({ name, label, tone, onClick, children }: CallButtonProps) => (
    <button type="button" onClick={onClick} aria-label={name} title={label} className="group flex flex-col items-center gap-2 cursor-pointer">
        <span className={`w-14 h-14 rounded-full centered shadow-lg transition group-active:scale-95 ${TONES[tone]}`}>{children}</span>
        <span className="text-xs text-zinc-500">{label}</span>
    </button>
);

export default CallButton;
