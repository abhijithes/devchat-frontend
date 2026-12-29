import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, Send } from "lucide-react";
import type { Message, MessageFile, MessageQuote } from "../../constant/messages";
import type { BaseUserInfo } from "../../constant/types";
import { useCall } from "../../contexts/CallContext";
import { uploadFiles } from "../../services/upload-service";
import { fullName } from "../../utils/fullName";
import { EVERYONE, splitAtNames } from "../../utils/mentions";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import { DropUpMenu } from "./drop-up";
import { EmojiPicker } from "./EmojiPicker";
import { FilePreview } from "./filePreview";
import MentionList from "./MentionList";
import NamesInField from "./NamesInField";
import { QuickSettings } from "./Quick-settings";
import ReplyStrip from "./ReplyStrip";
import { useAttachments } from "./useAttachments";
import { useMentionList } from "./useMentionList";
import { useTellTyping } from "./useTyping";
import VoiceRecorder from "./VoiceRecorder";

// On a phone, Enter makes a new line and only the button sends.
const PHONE_WIDTH = 720;

export type NewMessage = { text: string; files: MessageFile[]; messageType: Message["messageType"] };

interface MessageInputProps {
    roomId: string;
    /** The message that is being changed. Its text is put into the field. */
    editing: Message | null;
    onEdit: (text: string) => void;
    /** The message that is being answered. */
    replyingTo: MessageQuote | null;
    onCancelReply: () => void;
    onSend: (message: NewMessage) => void;
    /** Who can be mentioned: nobody in a private chat. */
    people: BaseUserInfo[];
    canCallEveryone: boolean;
    /** Floats above the box, at its right end. */
    above?: ReactNode;
}

const MessageInput = ({
    roomId,
    editing,
    onEdit,
    replyingTo,
    onCancelReply,
    onSend,
    people,
    canCallEveryone,
    above,
}: MessageInputProps) => {
    const { showSnackBar } = useSnackBar();
    const { state: callState } = useCall();
    const tellTyping = useTellTyping(roomId);
    const attachments = useAttachments();

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const [text, setText] = useState("");
    const [messageType, setMessageType] = useState<"text" | "code">("text");
    const [isRecording, setIsRecording] = useState(false);

    // The field keeps its own text. This is a copy, for the names in it and the send button.
    const refresh = () => {
        const field = textareaRef.current;
        if (!field) return;
        field.style.height = "auto";
        if (field.value) field.style.height = `${field.scrollHeight}px`;
        setText(field.value);
    };

    const isCode = (editing?.messageType ?? messageType) === "code";
    const mentions = useMentionList(textareaRef, isCode ? [] : people, !isCode && canCallEveryone, refresh);
    const listId = useId();
    const isListOpen = mentions.options.length > 0;
    const parts = splitAtNames(text, isCode ? [] : [...people.map(fullName), ...(canCallEveryone ? [EVERYONE] : [])]);
    const hasNames = parts.some(({ isName }) => isName);

    const wasEditing = useRef(false);
    useEffect(() => {
        const field = textareaRef.current;
        if (!field) return;
        if (editing) {
            field.value = editing.text ?? "";
            field.focus();
        } else if (wasEditing.current) {
            // Given up for a reply: the old words aren't the answer.
            field.value = "";
        }
        wasEditing.current = editing !== null;
        refresh();
    }, [editing]);

    const replyId = replyingTo?._id;
    useEffect(() => {
        if (replyId) textareaRef.current?.focus();
    }, [replyId]);

    const submit = () => {
        const field = textareaRef.current;
        const text = field?.value.trim() ?? "";
        const { uploaded } = attachments;
        if (!field || (!text && uploaded.length === 0)) return;

        if (editing) {
            onEdit(text);
        } else {
            onSend({ text, files: uploaded, messageType });
            attachments.clear();
        }
        field.value = "";
        mentions.close();
        refresh();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
        if (mentions.handleKey(e)) return;
        if (e.key === "Escape" && replyingTo) {
            onCancelReply();
            return;
        }
        if (e.key !== "Enter" || e.shiftKey || window.innerWidth < PHONE_WIDTH) return;
        submit();
        e.preventDefault();
    };

    const insertEmoji = (emoji: string) => {
        const field = textareaRef.current;
        if (!field) return;

        field.setRangeText(emoji, field.selectionStart, field.selectionEnd, "end");
        field.focus();
        refresh();
    };

    const sendVoice = async (blob: Blob, duration: number, waveform: number[]) => {
        try {
            const file = new File([blob], `voice-${Date.now()}.webm`, { type: "audio/webm" });
            const uploaded = await uploadFiles([file]);
            const files = uploaded.map((voice): MessageFile => ({ ...voice, type: "audio", duration, waveform }));
            onSend({ text: "", files, messageType: "voice" });
        } catch (err) {
            console.error("[Voice] Upload or send failed:", err);
            showSnackBar("Failed to send voice message.", "error", 3000);
        }
    };

    const hasInput = !!text.trim() || attachments.previews.length > 0;

    return (
        <div className="inset-x-2 md:inset-x-0 h-max bg-white/90 backdrop-blur-2xl shadow-xl border border-zinc-300 rounded-2xl flex flex-col items-end p-5 absolute bottom-5 z-20">
            {isListOpen ? (
                <MentionList
                    id={listId}
                    query={mentions.query}
                    options={mentions.options}
                    active={mentions.active}
                    memberCount={people.length + 1}
                    onChoose={mentions.choose}
                />
            ) : (
                above && <div className="absolute right-1 bottom-full mb-2.5">{above}</div>
            )}
            <ReplyStrip quote={replyingTo} onCancel={onCancelReply} />
            {!isRecording && (
                <FilePreview
                    files={attachments.previews}
                    removeFile={attachments.remove}
                    isPending={attachments.isUploading}
                />
            )}
            <div className="chat-input-btns flex w-full gap-2 items-end">
                {!isRecording && (
                    <>
                        <div className="relative flex w-full min-w-0">
                            {hasNames && <NamesInField parts={parts} fieldRef={textareaRef} />}
                            <textarea
                                ref={textareaRef}
                                onInput={() => {
                                    refresh();
                                    mentions.look();
                                    tellTyping();
                                }}
                                onClick={mentions.look}
                                onBlur={mentions.close}
                                className={`relative w-full outline-none min-h-8 max-h-[30vh] resize-none bg-transparent no-scrollbar break-words caret-black ${
                                    hasNames ? "text-transparent selection:bg-violet-600/30" : "text-black"
                                }`}
                                placeholder="Add message..."
                                aria-autocomplete="list"
                                aria-controls={isListOpen ? listId : undefined}
                                aria-activedescendant={isListOpen ? `${listId}-${mentions.active}` : undefined}
                                onKeyDown={handleKeyDown}
                            />
                        </div>
                        <div className="hidden md:block">
                            <EmojiPicker onEmojiSelect={insertEmoji} />
                        </div>
                        <DropUpMenu onFileSelect={attachments.add} />
                        <QuickSettings messageType={messageType} setMessageType={setMessageType} />
                    </>
                )}

                {/* Takes the place of the send button until something is written, and stays while recording */}
                {(!hasInput || isRecording) && (
                    <VoiceRecorder
                        onRecordingComplete={sendVoice}
                        onRecordingStateChange={setIsRecording}
                        disabled={attachments.isUploading || callState !== "idle"}
                    />
                )}

                {!isRecording && hasInput && (
                    <button
                        disabled={attachments.isUploading}
                        onClick={submit}
                        aria-label={editing ? "Save the change" : "Send"}
                        className="md:!w-max w-16 input-grad-btn centered"
                    >
                        {editing ? <Check /> : <Send />}
                    </button>
                )}
            </div>
        </div>
    );
};

export default MessageInput;
