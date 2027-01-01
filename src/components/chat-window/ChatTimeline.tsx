import { useMemo } from "react";
import CallNotesCard from "../call-notes/CallNotesCard";
import type { CallRecord, Message } from "../../constant/messages";
import { ChatLogMessage } from "../call/ChatLogMessage";
import GroupCallRecord from "../call/GroupCallRecord";
import MessageBox from "../chats/MessageBox";

type TimelineItem = { key: string; at: number } & (
    | { type: "message"; message: Message }
    | { type: "call"; call: CallRecord }
);

interface ChatTimelineProps {
    messages: Message[];
    /** Messages on their way, or that weren't sent. */
    outbox: Message[];
    calls: CallRecord[];
    myId?: string;
    isGroup: boolean;
    onReply: (message: Message) => void;
    onForward: (message: Message) => void;
    /** Goes to another message of this chat. */
    onOpenMessage: (messageId: string) => void;
    onEditMessage: (message: Message) => void;
    onRetry: (message: Message) => void;
    onDiscard: (message: Message) => void;
    onRedial: (call: CallRecord) => void;
    canCreateTasks: boolean;
    onCreateTask: (message: Message) => void;
    onOpenTask: (taskId: string) => void;
    /** Adds a task that the notes of a call suggest. */
    onAddTask: (suggestionId: string) => void;
    /** Shows everything that was said in a call. */
    onReadCall: (notesId: string) => void;
    /** The message that someone came here for. */
    highlightedId: string | null;
}

const messageItem = (message: Message): TimelineItem => ({
    type: "message",
    key: `msg-${message._id}`,
    at: new Date(message.createdAt).getTime(),
    message,
});

const toTimeline = (messages: Message[], calls: CallRecord[], outbox: Message[]): TimelineItem[] => {
    // Until December 2026, both sides saved the same call, each with its own _id.
    const oncePerCall = new Map<string, TimelineItem>();
    for (const call of calls) {
        const key = `call-${call.callId}`;
        if (!oncePerCall.has(key)) oncePerCall.set(key, { type: "call", key, at: new Date(call.endedAt).getTime(), call });
    }

    const saved = [...messages.map(messageItem), ...oncePerCall.values()].sort((a, b) => a.at - b.at);
    // Always last: their time comes from this computer, whose clock may be off.
    return [...saved, ...outbox.map(messageItem)];
};

/** Messages and calls together, from old to new. */
const ChatTimeline = ({ messages, outbox, calls, myId, onRedial, onAddTask, onReadCall, highlightedId, ...rest }: ChatTimelineProps) => {
    const items = useMemo(() => toTimeline(messages, calls, outbox), [messages, calls, outbox]);

    return (
        <>
            {items.map((item, index) => {
                if (item.type === "call") {
                    const { callerId } = item.call;
                    const caller = typeof callerId === "string" ? callerId : callerId?._id;
                    const { isGroup, notes, roomId } = item.call;
                    return (
                        <div key={item.key}>
                            {isGroup ? (
                                <GroupCallRecord call={item.call} isMine={caller === myId} />
                            ) : (
                                <ChatLogMessage call={item.call} onRedial={onRedial} isOutgoing={caller === myId} />
                            )}
                            {notes && (
                                <CallNotesCard
                                    notes={notes}
                                    roomId={roomId}
                                    canCreateTasks={rest.canCreateTasks}
                                    onAddTask={onAddTask}
                                    onOpenTask={rest.onOpenTask}
                                    onRead={onReadCall}
                                />
                            )}
                        </div>
                    );
                }

                const previous = items[index - 1];
                const senderId = item.message.senderId?._id;
                return (
                    <div key={item.key} id={`message-${item.message._id}`}>
                        <MessageBox
                            message={item.message}
                            align={senderId === myId ? "right" : "left"}
                            showAvatar={previous?.type !== "message" || previous.message.senderId?._id !== senderId}
                            isHighlighted={item.message._id === highlightedId}
                            {...rest}
                        />
                    </div>
                );
            })}
        </>
    );
};

export default ChatTimeline;
