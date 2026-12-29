import { LogOut, UserPlus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { BaseUserInfo } from "../../constant/types";
import { useUsersInChat } from "../../contexts/chatListContext";
import { leaveGroup, removeGroupMember } from "../../services/chat-service";
import type { ChatsListType } from "../../types/chat";
import { getUserPublicInfo } from "../../utils/token";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import Avatar from "../userIcon/Avatar";
import ConfirmDialog from "./ConfirmDialog";
import GroupName from "./GroupName";
import MemberRow from "./MemberRow";
import { useGroupChange } from "./useGroupChange";

const ACTION = "w-full flex items-center gap-3.5 p-2 rounded-xl text-[15px] font-medium hover:bg-zinc-100 transition-colors cursor-pointer";
const ACTION_ICON = "size-11 shrink-0 centered rounded-full";

const fullName = ({ firstName, lastName }: BaseUserInfo) => `${firstName} ${lastName ?? ""}`.trim();

/** What leaving means for the group, when it is more than one person less. */
const leavingNote = (chat: ChatsListType, others: BaseUserInfo[], myId?: string) => {
    if (others.length === 0) return "You are the only one left, so the group and its messages will be deleted.";
    const isOnlyAdmin = chat.admins?.length === 1 && chat.admins[0] === myId;
    // The server lists members in the order they joined, and makes the first one admin.
    return isOnlyAdmin ? `You are the only admin, so ${fullName(others[0])} will become the admin.` : undefined;
};

const GroupMembers = ({ chat, onAdd }: { chat: ChatsListType; onAdd: () => void }) => {
    const { onlineUsers } = useUsersInChat();
    const { showSnackBar } = useSnackBar();
    const navigate = useNavigate();
    const [removing, setRemoving] = useState<BaseUserInfo | null>(null);
    const [isLeaving, setIsLeaving] = useState(false);

    const myId = getUserPublicInfo()?.id;
    const groupName = chat.name || "this group";
    const isAdmin = (id?: string) => !!id && !!chat.admins?.includes(id);
    const iAmAdmin = isAdmin(myId);
    const others = chat.allMembers.filter(({ _id }) => _id !== myId);

    // You first, then the admins, then everyone else by name
    const rank = ({ _id }: BaseUserInfo) => (_id === myId ? 0 : isAdmin(_id) ? 1 : 2);
    const members = [...chat.allMembers].sort((a, b) => rank(a) - rank(b) || fullName(a).localeCompare(fullName(b)));

    const removal = useGroupChange((member: BaseUserInfo) => removeGroupMember(chat.roomId, member._id), {
        onSaved: (member) => showSnackBar(`${fullName(member)} was removed`, "info", 3000),
        failed: "This person couldn't be removed. Please try again.",
    });
    const leaving = useGroupChange(() => leaveGroup(chat.roomId), {
        onSaved: () => {
            showSnackBar(`You left ${groupName}`, "info", 3000);
            navigate("/chat", { replace: true });
        },
        failed: "You couldn't leave the group. Please try again.",
    });

    return (
        <div className="flex-1 overflow-y-auto px-3 pb-6">
            <div className="flex flex-col items-center text-center px-2 pt-3 pb-7">
                <Avatar name={chat.name || "Group"} style="size-23 text-4xl mb-4" />
                <GroupName key={chat.roomId} chat={chat} canEdit={iAmAdmin} />
            </div>

            <h3 className="px-2 pb-2 text-sm font-semibold text-zinc-600">Members</h3>
            {iAmAdmin && (
                <button type="button" onClick={onAdd} className={`${ACTION} text-violet-700`}>
                    <span className={`${ACTION_ICON} bg-violet-100`}>
                        <UserPlus size={20} />
                    </span>
                    Add people
                </button>
            )}
            <ul>
                {members.map((member) => (
                    <MemberRow
                        key={member._id}
                        member={member}
                        isMe={member._id === myId}
                        isAdmin={isAdmin(member._id)}
                        isOnline={onlineUsers.includes(member._id)}
                        onRemove={iAmAdmin && member._id !== myId ? () => setRemoving(member) : undefined}
                    />
                ))}
            </ul>

            <hr className="mx-2 my-4 border-zinc-200" />
            <button type="button" onClick={() => setIsLeaving(true)} className={`${ACTION} text-red-600`}>
                <span className={`${ACTION_ICON} bg-red-50`}>
                    <LogOut size={20} />
                </span>
                Leave group
            </button>

            {removing && (
                <ConfirmDialog
                    name={removing.firstName}
                    picture={removing.profilePicture}
                    title={`Remove ${fullName(removing)}?`}
                    text="They will no longer see this group or its messages. You can add them again later."
                    action="Remove"
                    isPending={removal.isPending}
                    onCancel={() => setRemoving(null)}
                    onConfirm={() => removal.mutate(removing, { onSettled: () => setRemoving(null) })}
                />
            )}
            {isLeaving && (
                <ConfirmDialog
                    name={chat.name || "Group"}
                    title={`Leave ${groupName}?`}
                    text={
                        others.length > 0
                            ? "You will no longer see this group or its messages. An admin can add you again."
                            : "This can't be undone."
                    }
                    note={leavingNote(chat, others, myId)}
                    action="Leave"
                    isPending={leaving.isPending}
                    onCancel={() => setIsLeaving(false)}
                    onConfirm={() => leaving.mutate(undefined, { onSettled: () => setIsLeaving(false) })}
                />
            )}
        </div>
    );
};

export default GroupMembers;
