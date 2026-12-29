import { MessageSquareCode } from "lucide-react";
import { useState } from "react";
import { AiIcon } from "../../constant/icons";
import type { Message } from "../../constant/messages";
import DialogueBox from "../dailogue-box/dialogueBox";
import AiMessageDialog from "./AiMessageDialog";

/** Under a message with code: the review by AI. */
const CodeActions = ({ message }: { message: Message }) => {
    const [isAiDialogOpen, setIsAiDialogOpen] = useState(false);

    return (
        <>
            <div className="w-max h-max bg-white mt-2 px-2 md:px-5 py-0 md:py-2 rounded-2xl flex items-center space-x-2">
                <div className="icon-hover ">
                    <MessageSquareCode />
                </div>
                <button
                    type="button"
                    className="icon-hover"
                    onClick={() => setIsAiDialogOpen(true)}
                    aria-label="Open AI message preview"
                >
                    <img src={AiIcon} alt="AI Icon" className="w-7 h-7 block " />
                </button>
            </div>
            <DialogueBox
                opened={isAiDialogOpen}
                onClose={() => setIsAiDialogOpen(false)}
                className="h-[88vh] w-[95vw] max-w-5xl overflow-hidden rounded-[28px] border-0 shadow-[0_30px_90px_rgba(15,23,42,0.2)]"
                noPadding
            >
                <AiMessageDialog
                    opened={isAiDialogOpen}
                    messageContent={message.text ?? ""}
                    messageId={message._id}
                    roomId={message.roomId}
                />
            </DialogueBox>
        </>
    );
};

export default CodeActions;
