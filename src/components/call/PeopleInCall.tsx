import { MicOff } from "lucide-react";
import { useCall } from "../../contexts/CallContext";
import { useUsersInChat } from "../../contexts/chatListContext";
import { getUserPublicInfo } from "../../utils/token";
import Avatar from "../userIcon/Avatar";

interface TileProps {
    name: string;
    picture?: string;
    isMuted: boolean;
    isSpeaking: boolean;
}

const Tile = ({ name, picture, isMuted, isSpeaking }: TileProps) => (
    <li className="w-20 flex flex-col items-center gap-1.5 animate-pop-in">
        <div className="relative">
            <Avatar
                name={name}
                picture={picture}
                style={`w-16 h-16 text-xl transition-shadow duration-200 ring-3 ${isSpeaking && !isMuted ? "ring-green-500" : "ring-transparent"}`}
            />
            {isMuted && (
                <span className="absolute -bottom-0.5 -right-0.5 size-6 centered rounded-full bg-zinc-800 text-white border-2 border-white">
                    <MicOff size={12} aria-label="Muted" />
                </span>
            )}
        </div>
        <span className="w-full text-center text-xs text-zinc-700 truncate">{name}</span>
    </li>
);

/** Everyone in the call of a group. The ring around a picture shows who is speaking. */
const PeopleInCall = () => {
    const { roomId, people, isMuted, amISpeaking } = useCall();
    const { usersInChat } = useUsersInChat();
    const members = usersInChat.find((chat) => chat.roomId === roomId)?.allMembers ?? [];
    const me = getUserPublicInfo();

    return (
        <ul className="w-full max-h-[40vh] overflow-y-auto flex flex-wrap justify-center gap-x-3 gap-y-4 p-1">
            <Tile name="You" picture={me?.profilePicture} isMuted={isMuted} isSpeaking={amISpeaking} />
            {people.map((person) => {
                const member = members.find(({ _id }) => _id === person.id);
                return (
                    <Tile
                        key={person.id}
                        name={member?.firstName ?? "Someone"}
                        picture={member?.profilePicture}
                        isMuted={person.isMuted}
                        isSpeaking={person.isSpeaking}
                    />
                );
            })}
        </ul>
    );
};

export default PeopleInCall;
