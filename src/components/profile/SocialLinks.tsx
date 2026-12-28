import { X } from "lucide-react";
import type { SocialLink } from "../../types/user";
import { fieldStyle } from "./fieldStyle";
import { EditButton } from "./ProfileField";

interface SocialLinksProps {
    links: SocialLink[];
    isEditing: boolean;
    disabled: boolean;
    onToggleEdit: () => void;
    onChange: (links: SocialLink[]) => void;
}

export const SocialLinks = ({ links, isEditing, disabled, onToggleEdit, onChange }: SocialLinksProps) => {
    const change = (index: number, update: Partial<SocialLink>) =>
        onChange(links.map((link, i) => (i === index ? { ...link, ...update } : link)));

    return (
        <div className="flex flex-col sm:flex-row md:gap-4 p-4 rounded-xl border border-zinc-200 transition-colors duration-200">
            <h3 className="text-base md:text-lg font-semibold text-gray-700 md:min-w-[120px] sm:mt-2">Social Links</h3>

            <div className="flex-1 flex flex-col gap-3 mt-2">
                {links.length === 0 && <p className="text-gray-500">No social links added yet.</p>}

                {links.map((social, index) => (
                    <div
                        key={index}
                        className="flex flex-col items-center gap-3 border-b border-gray-200 pb-2 relative"
                    >
                        <input
                            type="text"
                            aria-label="Platform"
                            value={social.field}
                            onChange={(e) => change(index, { field: e.target.value })}
                            placeholder="Platform (e.g., LinkedIn)"
                            className="w-full bg-transparent text-lg outline-none transition-all duration-200 font-medium"
                            disabled={!isEditing || disabled}
                        />
                        <input
                            type="text"
                            aria-label="Profile link"
                            value={social.link}
                            onChange={(e) => change(index, { link: e.target.value })}
                            placeholder="Profile link"
                            className={`w-full m-x-2 ${fieldStyle(isEditing)} max-md:text-base`}
                            disabled={!isEditing || disabled}
                        />
                        {isEditing && (
                            <button
                                aria-label="Remove link"
                                onClick={() => onChange(links.filter((_, i) => i !== index))}
                                disabled={disabled}
                                className="absolute top-0 right-2 p-2 text-gray-400 hover:text-red-500 hover:bg-white rounded-lg transition-colors duration-200"
                            >
                                <X />
                            </button>
                        )}
                    </div>
                ))}

                {isEditing && (
                    <button
                        onClick={() => onChange([...links, { field: "", link: "" }])}
                        disabled={disabled}
                        className="self-start mt-2 px-3 py-2 bg-blue-50 text-gray-700 font-medium rounded-lg hover:bg-blue-100 transition-all duration-200"
                    >
                        + Add Social Link
                    </button>
                )}

                <div className="mt-2">
                    <EditButton label="social links" onClick={onToggleEdit} disabled={disabled} />
                </div>
            </div>
        </div>
    );
};
