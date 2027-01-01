import { canListen } from "../../contexts/call/listener";
import { useCall } from "../../contexts/CallContext";
import { useUsersInChat } from "../../contexts/chatListContext";
import { getUserPublicInfo } from "../../utils/token";
import NotesDialog from "./NotesDialog";

/** Someone in the call wants notes, and this person didn't answer yet. */
const NotesQuestion = () => {
    const { roomId, notes, answerNotes } = useCall();
    const { usersInChat } = useUsersInChat();
    const myId = getUserPublicInfo()?.id;
    if (notes?.state !== "asking" || !myId || !notes.waitingFor.includes(myId)) return null;

    const members = usersInChat.find((chat) => chat.roomId === roomId)?.allMembers ?? [];
    const asker = members.find(({ _id }) => _id === notes.askedBy)?.firstName ?? "Someone";

    if (!canListen()) {
        return (
            <NotesDialog
                text={`${asker} wants notes of this call, but this browser can't take them. Without you, there are none.`}
                no="OK"
                onAnswer={() => answerNotes(false)}
            />
        );
    }
    return (
        <NotesDialog
            text={notes.hasStarted ? "Notes are being taken of this call. They wait until you agree." : `${asker} wants to take notes. Everyone in the call has to agree.`}
            yes="Agree"
            no="No, thanks"
            onAnswer={answerNotes}
        />
    );
};

export default NotesQuestion;
