import { EllipsisVertical } from "lucide-react";
import { Link } from "react-router-dom";
import type { BaseUserInfo } from "../../constant/types";
import { fullName } from "../../utils/fullName";
import Avatar from "../userIcon/Avatar";

interface MemberRowProps {
    member: BaseUserInfo;
    isMe: boolean;
    isAdmin: boolean;
    isOnline: boolean;
    /** Only for someone who may change this person's place in the group. */
    onOptions?: () => void;
}

const MemberRow = ({ member, isMe, isAdmin, isOnline, onOptions }: MemberRowProps) => {
    const name = fullName(member);
    return (
        <li className="flex items-center rounded-xl hover:bg-zinc-100 transition-colors">
            <Link to={`/viewprofile/${member._id}`} className="flex-1 min-w-0 flex items-center gap-3.5 p-2">
                <span className="relative shrink-0">
                    <Avatar name={member.firstName} picture={member.profilePicture} style="size-11" />
                    {isOnline && (
                        <span
                            role="img"
                            aria-label="Online"
                            className="absolute right-0 bottom-0 size-3 rounded-full bg-green-500 border-2 border-white"
                        />
                    )}
                </span>
                <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2 text-[15px] font-medium">
                        <span className="truncate">
                            {name}
                            {isMe && " (you)"}
                        </span>
                        {isAdmin && (
                            <span className="shrink-0 px-2 py-px rounded-full bg-violet-100 text-violet-700 text-xs">Admin</span>
                        )}
                    </span>
                    <span className="block truncate text-[13px] text-zinc-500">{member.email}</span>
                </span>
            </Link>
            {onOptions && (
                <button
                    type="button"
                    onClick={onOptions}
                    aria-label={`Options for ${name}`}
                    className="size-11 shrink-0 centered rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                >
                    <EllipsisVertical size={20} />
                </button>
            )}
        </li>
    );
};

export default MemberRow;
