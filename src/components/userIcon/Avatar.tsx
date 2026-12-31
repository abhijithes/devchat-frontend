import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { colorNumber } from "../../utils/personColor";

// Also in public/sw.js and board/pointerColor.ts
const COLORS = [
    "bg-linear-to-r from-red-700  to-red-400",
    "bg-linear-to-r from-blue-700  to-blue-400",
    "bg-linear-to-r from-green-700  to-green-400",
    "bg-linear-to-r from-yellow-700  to-yellow-400",
    "bg-linear-to-r from-purple-700  to-purple-400",
    "bg-linear-to-r from-pink-700  to-pink-400",
    "bg-linear-to-r from-indigo-700  to-indigo-400",
    "bg-linear-to-r from-teal-700  to-teal-400",
];

const colorOf = (name: string) => COLORS[colorNumber(name, COLORS.length)];

interface AvatarProps {
    name?: string;
    picture?: string;
    /** Size, and anything else about how it looks. */
    style?: string;
    /** What a click does, in words. */
    title?: string;
    /** Without it, the picture is only there to look at. */
    onClick?: () => void;
}

/** The round picture of a person or group, or the first letter of the name. */
const Avatar = ({ name, picture, style = "w-10 h-10", title, onClick }: AvatarProps) => {
    if (!name?.trim()) return null;

    const className = `${style}  rounded-full flex items-center justify-center ${colorOf(name)} text-white border-2 border-white font-bold overflow-hidden relative shrink-0`;
    const content: ReactNode = picture ? (
        <img src={picture} alt={name} className="w-full h-full object-cover" />
    ) : (
        name.trim().charAt(0).toUpperCase()
    );

    if (!onClick) return <div className={className}>{content}</div>;

    return (
        <button type="button" title={title} onClick={onClick} className={`${className} cursor-pointer group`}>
            {content}
            <div
                className={`${style}  centered  absolute top-0 left-0 rounded-full translate-full group-hover:bg-black/60 group-hover:translate-0 transition-all`}
            >
                <ChevronRight size={15} />
            </div>
        </button>
    );
};

export default Avatar;
