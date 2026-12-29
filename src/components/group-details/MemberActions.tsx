import { ShieldMinus, ShieldPlus, UserMinus, X } from "lucide-react";
import { useState } from "react";
import type { BaseUserInfo } from "../../constant/types";
import { makeGroupAdmin, removeGroupAdmin, removeGroupMember } from "../../services/chat-service";
import { fullName } from "../../utils/fullName";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import Avatar from "../userIcon/Avatar";
import ConfirmDialog from "./ConfirmDialog";
import Overlay from "./Overlay";
import { useGroupChange } from "./useGroupChange";

type Action = "makeAdmin" | "removeAdmin" | "remove";

interface MemberActionsProps {
    roomId: string;
    member: BaseUserInfo;
    isAdmin: boolean;
    onClose: () => void;
}

const REQUESTS = { makeAdmin: makeGroupAdmin, removeAdmin: removeGroupAdmin, remove: removeGroupMember };

const QUESTIONS = {
    makeAdmin: {
        title: (name: string) => `Make ${name} an admin?`,
        text: "They can rename the group, add and remove people, and choose the admins, just like you.",
        action: "Make admin",
        done: (name: string) => `${name} is now an admin`,
    },
    removeAdmin: {
        title: (name: string) => `Remove ${name} as admin?`,
        text: "They stay in the group, but can't change it any more. You can make them an admin again.",
        action: "Remove",
        done: (name: string) => `${name} is no longer an admin`,
    },
    remove: {
        title: (name: string) => `Remove ${name}?`,
        text: "They will no longer see this group or its messages. You can add them again later.",
        action: "Remove",
        done: (name: string) => `${name} was removed`,
    },
};

const ROW = "w-full flex items-center gap-3.5 p-2 rounded-xl text-[15px] font-medium text-left hover:bg-zinc-100 transition-colors cursor-pointer";
const ROW_ICON = "size-11 shrink-0 centered rounded-full";

/** What an admin can do with someone in the group: a menu first, and then a question. */
const MemberActions = ({ roomId, member, isAdmin, onClose }: MemberActionsProps) => {
    const { showSnackBar } = useSnackBar();
    const [asked, setAsked] = useState<Action | null>(null);
    const name = fullName(member);

    const { mutate, isPending } = useGroupChange((action: Action) => REQUESTS[action](roomId, member._id), {
        onSaved: (action) => {
            showSnackBar(QUESTIONS[action].done(name), "info", 3000);
            onClose();
        },
        failed: "This couldn't be changed. Please try again.",
    });

    if (asked) {
        const { title, text, action } = QUESTIONS[asked];
        return (
            <ConfirmDialog
                name={member.firstName}
                picture={member.profilePicture}
                title={title(name)}
                text={text}
                action={action}
                isHarmless={asked === "makeAdmin"}
                isPending={isPending}
                onCancel={onClose}
                onConfirm={() => mutate(asked, { onError: onClose })}
            />
        );
    }

    return (
        // At the bottom of a phone, near the thumb
        <Overlay onClose={onClose} className="items-end md:items-center md:p-5">
            <div
                role="dialog"
                aria-modal="true"
                aria-label={`Options for ${name}`}
                className="w-full md:max-w-93 px-3 pt-4 pb-6 md:pb-3 rounded-t-2xl md:rounded-2xl bg-white shadow-2xl transition-transform duration-200 ease-out starting:translate-y-full md:starting:translate-y-2 motion-reduce:transition-none"
            >
                <div className="flex items-center gap-3.5 px-2 pb-3">
                    <Avatar name={member.firstName} picture={member.profilePicture} style="size-11" />
                    <p className="flex-1 min-w-0 truncate text-[17px] font-semibold">{name}</p>
                    <button
                        type="button"
                        autoFocus
                        onClick={onClose}
                        aria-label="Close"
                        className="size-11 shrink-0 centered rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                    >
                        <X size={22} />
                    </button>
                </div>
                <button type="button" onClick={() => setAsked(isAdmin ? "removeAdmin" : "makeAdmin")} className={ROW}>
                    <span className={`${ROW_ICON} bg-violet-100 text-violet-700`}>
                        {isAdmin ? <ShieldMinus size={20} /> : <ShieldPlus size={20} />}
                    </span>
                    {isAdmin ? "Remove as admin" : "Make admin"}
                </button>
                <button type="button" onClick={() => setAsked("remove")} className={`${ROW} text-red-600`}>
                    <span className={`${ROW_ICON} bg-red-50`}>
                        <UserMinus size={20} />
                    </span>
                    Remove from group
                </button>
            </div>
        </Overlay>
    );
};

export default MemberActions;
