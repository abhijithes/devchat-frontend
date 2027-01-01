import { NotebookPen } from "lucide-react";
import { useState } from "react";
import { canListen } from "../../contexts/call/listener";
import { useCall } from "../../contexts/CallContext";
import CallButton from "../call/CallButton";
import NotesDialog from "./NotesDialog";

/** Asks for notes of this call, or stops them. */
const NotesButton = () => {
    const { state, notes, askForNotes, stopNotes } = useCall();
    const [isAsking, setIsAsking] = useState(false);
    if (state !== "active" || !canListen()) return null;

    if (notes && notes.state !== "off") {
        const isOn = notes.state === "on";
        return (
            <CallButton name={isOn ? "Stop taking notes" : "Take the question about notes back"} label={isOn ? "Stop notes" : "Cancel"} tone="violet" onClick={stopNotes}>
                <NotebookPen size={22} />
            </CallButton>
        );
    }
    return (
        <>
            <CallButton name="Take notes" label="Notes" tone="plain" onClick={() => setIsAsking(true)}>
                <NotebookPen size={22} />
            </CallButton>
            {isAsking && (
                <NotesDialog
                    text="Everyone in the call has to agree first."
                    yes="Ask everyone"
                    no="Cancel"
                    onAnswer={(agrees) => {
                        setIsAsking(false);
                        if (agrees) askForNotes();
                    }}
                />
            )}
        </>
    );
};

export default NotesButton;
