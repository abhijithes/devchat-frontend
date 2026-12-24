import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { Edit } from "@mui/icons-material";
import { fieldStyle } from "./fieldStyle";

export const EditButton = ({ label, ...props }: { label: string; onClick: () => void; disabled: boolean }) => (
    <button
        aria-label={`Edit ${label}`}
        className="p-2 text-gray-400 hover:text-blue-500 hover:bg-white rounded-lg transition-colors duration-200"
        {...props}
    >
        <Edit className="w-5 h-5" />
    </button>
);

interface ProfileFieldProps extends InputHTMLAttributes<HTMLInputElement> {
    label: string;
    isEditing: boolean;
    children?: ReactNode;
}

/** A line of the profile. The button to edit it goes in as a child. */
export const ProfileField = ({ label, isEditing, disabled, children, ...input }: ProfileFieldProps) => {
    const id = useId();
    return (
        <div className="flex flex-col sm:flex-row sm:items-center md:gap-4 p-4 rounded-xl border border-zinc-200 transition-colors duration-200 max-w-full">
            <label htmlFor={id} className="text-base md:text-lg font-semibold text-gray-700 sm:min-w-[120px]">
                {label}
            </label>
            <div className="flex-1 max-w-full flex items-center gap-3">
                <input
                    id={id}
                    type="text"
                    className={`flex-1 min-w-0 ${fieldStyle(isEditing)}`}
                    disabled={!isEditing || disabled}
                    {...input}
                />
                {children}
            </div>
        </div>
    );
};
