import { Check, ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";

interface PickerProps {
    label: string;
    placeholder: string;
    /** What is chosen. */
    value?: ReactNode;
    isOpen: boolean;
    onToggle: () => void;
    disabled?: boolean;
    children: ReactNode;
}

/** A field that opens a list to choose from, right below it. */
export const Picker = ({ label, placeholder, value, isOpen, onToggle, disabled, children }: PickerProps) => {
    const id = useId();
    return (
        <div>
            <span id={`${id}-label`} className="block mb-1.5 text-sm font-medium text-zinc-600">
                {label}
            </span>
            <button
                type="button"
                id={id}
                aria-labelledby={`${id}-label ${id}`}
                aria-expanded={isOpen}
                onClick={onToggle}
                disabled={disabled}
                className={`w-full min-h-12 px-3.5 flex items-center gap-2.5 rounded-lg bg-zinc-50 border text-left cursor-pointer disabled:cursor-default ${
                    isOpen ? "border-black" : "border-zinc-300"
                } ${value ? "" : "text-zinc-500"}`}
            >
                <span className="flex-1 min-w-0 flex items-center gap-2.5">{value ?? placeholder}</span>
                <ChevronDown size={20} aria-hidden="true" className={`shrink-0 text-zinc-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>
            {isOpen && <div className="mt-2 p-1.5 rounded-xl border border-zinc-200">{children}</div>}
        </div>
    );
};

interface OptionProps {
    title: string;
    note?: string;
    picture?: ReactNode;
    isChosen?: boolean;
    disabled?: boolean;
    onChoose?: () => void;
}

export const Option = ({ title, note, picture, isChosen = false, disabled, onChoose }: OptionProps) => (
    <button
        type="button"
        aria-pressed={isChosen}
        disabled={disabled}
        onClick={onChoose}
        className="w-full min-h-12.5 px-2.5 py-1.5 flex items-center gap-3 rounded-lg text-left enabled:hover:bg-zinc-100 enabled:cursor-pointer transition-colors"
    >
        {picture && <span className={disabled ? "opacity-45" : ""}>{picture}</span>}
        <span className="flex-1 min-w-0">
            <span className={`block truncate text-[15px] font-medium ${disabled ? "opacity-45" : ""}`}>{title}</span>
            {note && <span className="block truncate text-[13px] text-zinc-500">{note}</span>}
        </span>
        {isChosen && <Check size={18} aria-hidden="true" className="shrink-0 text-violet-700" />}
    </button>
);
