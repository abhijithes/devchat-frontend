import { Phone } from "lucide-react";
import { useCall } from "../../contexts/CallContext";
import type { ChatsListType } from "../../types/chat";
import { getUserPublicInfo } from "../../utils/token";
import Avatar from "../userIcon/Avatar";

const MAX_PICTURES = 3;

/** "Asha", "Asha and Ben" or "Asha, Ben and 2 more" */
const listNames = (names: string[]) => {
    if (names.length <= 1) return names[0] ?? "Someone";
    if (names.length === 2) return `${names[0]} and ${names[1]}`;
    return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
};

/** On top of a group's chat while a call runs in it that this person isn't in. */
const GroupCallBar = ({ chat }: { chat: ChatsListType }) => {
    const { state, roomId, groupCalls, joinGroupCall } = useCall();
    const running = groupCalls.find((call) => call.roomId === chat.roomId);
    const isInCall = state !== "idle" && state !== "ended";
    if (!running || running.people.length === 0 || (isInCall && roomId === chat.roomId)) return null;

    const myId = getUserPublicInfo()?.id;
    const people = running.people.flatMap((id) => chat.allMembers.find((member) => member._id === id) ?? []);
    // Their own name is there when they are in the call on another device.
    const names = people.map((person) => (person._id === myId ? "You" : person.firstName));

    return (
        <div className="shrink-0 flex items-center gap-3 mt-2 mx-2 md:mx-0 px-3 py-2 rounded-xl bg-green-100 text-green-900 animate-rise-in">
            <div aria-hidden="true" className="flex -space-x-2">
                {people.slice(0, MAX_PICTURES).map((person) => (
                    <Avatar key={person._id} name={person.firstName} picture={person.profilePicture} style="w-8 h-8 text-sm" />
                ))}
            </div>
            <p className="flex-1 min-w-0 text-sm">
                <span className="block font-medium">Group call</span>
                <span className="block text-xs truncate">{listNames(names)}</span>
            </p>
            <button
                type="button"
                onClick={() => joinGroupCall(chat)}
                disabled={isInCall}
                title={isInCall ? "Leave your other call first" : undefined}
                className="shrink-0 flex items-center gap-1.5 px-4 min-h-10 rounded-full bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
                <Phone size={15} /> Join
            </button>
        </div>
    );
};

export default GroupCallBar;
