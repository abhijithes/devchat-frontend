import { Check } from "lucide-react";
import Avatar from "../userIcon/Avatar";

interface CheckOptionProps {
    title: string;
    note: string;
    /** For the round picture, as everywhere else: the first name, or the name of a group. */
    name: string;
    picture?: string;
    checked: boolean;
    disabled?: boolean;
    onToggle: () => void;
}

/** A person or a chat in a list where several can be chosen. */
const CheckOption = ({ title, note, name, picture, checked, disabled = false, onToggle }: CheckOptionProps) => (
    <li>
        <label
            className={`flex items-center gap-3.5 p-2 pr-3 rounded-xl has-focus-visible:ring-2 has-focus-visible:ring-violet-500 transition ${
                disabled ? "opacity-45" : "cursor-pointer hover:bg-zinc-100"
            }`}
        >
            <Avatar name={name} picture={picture} style="size-11" />
            <span className="flex-1 min-w-0">
                <span className="block truncate text-[15px] font-medium">{title}</span>
                <span className="block truncate text-[13px] text-zinc-500">{note}</span>
            </span>
            <input type="checkbox" checked={checked} disabled={disabled} onChange={onToggle} className="sr-only" />
            <span
                aria-hidden="true"
                className={`size-5.5 shrink-0 centered rounded-md border-2 transition-colors ${
                    checked ? "bg-linear-to-tr from-cyan-300 to-blue-700 border-blue-600 text-white" : "border-gray-400"
                }`}
            >
                {checked && <Check size={14} strokeWidth={3} />}
            </span>
        </label>
    </li>
);

export default CheckOption;
