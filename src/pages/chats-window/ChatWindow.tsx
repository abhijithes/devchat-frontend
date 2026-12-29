import { useEffect, useRef, useState } from "react";
import ChatHeader from "../../components/chat-window/ChatHeader";
import ChatTimeline from "../../components/chat-window/ChatTimeline";
import MessageInput, { type NewMessage } from "../../components/chat-window/MessageInput";
import TypingIndicator from "../../components/chat-window/TypingIndicator";
import { useChatMessages } from "../../components/chat-window/useChatMessages";
import { useJumpToMessage } from "../../components/chat-window/useJumpToMessage";
import { useEditMessage } from "../../components/chat-window/useMessageActions";
import { useSendMessage } from "../../components/chat-window/useSendMessage";
import { useTypingUsers } from "../../components/chat-window/useTyping";
import { LeftMessageSkeleton, RightMessageSkeleton } from "../../components/chats/MessageSkeletons";
import Spinner from "../../components/loaders/Spinner";
import CreateTaskDialog from "../../components/message-task/CreateTaskDialog";
import TaskPanel from "../../components/message-task/TaskPanel";
import { useManagedProjects } from "../../components/message-task/useManagedProjects";
import { useTaskPanels } from "../../components/message-task/useTaskPanels";
import { MessageSounds } from "../../constant/audio-files";
import type { CallRecord, Message } from "../../constant/messages";
import { useCall } from "../../contexts/CallContext";
import { useUsersInChat } from "../../contexts/chatListContext";
import { getUserPublicInfo } from "../../utils/token";

// Someone reading older messages isn't pulled down when a new one arrives.
const NEAR_BOTTOM_PX = 200;

const ChatWindow = () => {
    const { activeChat, onlineUsers } = useUsersInChat();
    const roomId = activeChat?.roomId;
    const { startCall } = useCall();

    const chatMessages = useChatMessages(roomId);
    const { messages, calls, isLoading, isFetchingOlder, hasOlder, loadOlder } = chatMessages;
    const typing = useTypingUsers(roomId);
    const [sendSound] = useState(() => new Audio(MessageSounds.sent));
    const { outbox, send, retry, discard } = useSendMessage(roomId, () => {
        sendSound.play().catch((err) => console.error(err));
    });
    const { mutate: editMessage } = useEditMessage();
    const [editing, setEditing] = useState<Message | null>(null);

    const listRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    const isFirstScroll = useRef(true);

    useEffect(() => {
        isFirstScroll.current = true;
        setEditing(null);
    }, [roomId]);

    // To the newest message: at once when a chat opens, and after that only for someone who is near it
    useEffect(() => {
        const list = listRef.current;
        if (!list) return;

        if (isFirstScroll.current && (messages.length > 0 || calls.length > 0)) {
            bottomRef.current?.scrollIntoView();
            isFirstScroll.current = false;
        } else if (list.scrollHeight - list.scrollTop - list.clientHeight < NEAR_BOTTOM_PX) {
            bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, calls, outbox, typing]);

    // After the effect above, so that a link to one message wins over the newest one.
    const highlightedId = useJumpToMessage(roomId, chatMessages);

    const canCreateTasks = useManagedProjects().length > 0;
    const panels = useTaskPanels();
    const messageForTask = canCreateTasks && messages.find(({ _id }) => _id === panels.messageId);

    // At the top, older messages are loaded above the ones that are in view.
    const handleScroll = async () => {
        const list = listRef.current;
        if (!list || list.scrollTop !== 0 || !hasOlder || isFetchingOlder) return;

        const heightBefore = list.scrollHeight;
        await loadOlder();
        requestAnimationFrame(() => {
            list.scrollTop = list.scrollHeight - heightBefore;
        });
    };

    const handleSend = (message: NewMessage) => {
        if (roomId) send({ roomId, ...message });
    };

    const handleEdit = (text: string) => {
        if (editing) editMessage({ id: editing._id, roomId: editing.roomId, text });
        setEditing(null);
    };

    const handleRedial = (call: CallRecord) => {
        if (activeChat && activeChat.type !== "group") startCall(activeChat.user, activeChat.roomId, call.kind);
    };

    const isEmpty = messages.length + calls.length + outbox.length === 0;

    return (
        <section className="w-full h-full overflow-auto flex flex-col relative">
            {activeChat ? (
                <ChatHeader chat={activeChat} isOnline={onlineUsers.includes(activeChat.user._id)} />
            ) : (
                <h2 className="text-xl font-semibold">Select a chat to start messaging</h2>
            )}

            {/* Messages */}
            <div
                className="w-full h-full px-2 sm:pr-5 sm:pl-0  overflow-auto flex flex-col mt-0 pt-8 pb-32"
                ref={listRef}
                onScroll={handleScroll}
            >
                {isLoading && (
                    <>
                        <LeftMessageSkeleton />
                        <RightMessageSkeleton />
                        <LeftMessageSkeleton />
                        <RightMessageSkeleton />
                    </>
                )}

                {isFetchingOlder && (
                    <div className="flex justify-center py-3">
                        <Spinner />
                    </div>
                )}

                {!isLoading && isEmpty ? (
                    <div className="w-full h-full centered text-gray-500">No messages yet. Start the conversation!</div>
                ) : (
                    <ChatTimeline
                        messages={messages}
                        outbox={outbox}
                        calls={calls}
                        myId={getUserPublicInfo()?.id}
                        onEditMessage={setEditing}
                        onRetry={retry}
                        onDiscard={discard}
                        onRedial={handleRedial}
                        canCreateTasks={canCreateTasks}
                        onCreateTask={({ _id }) => panels.createTask(_id)}
                        onOpenTask={panels.openTask}
                        highlightedId={highlightedId}
                    />
                )}
                <TypingIndicator users={typing} show={typing.length !== 0} />
                <div ref={bottomRef}></div>
            </div>

            {!activeChat ? null : activeChat.type !== "group" && activeChat.user.removed ? (
                <p className="w-[98%] bg-white border border-zinc-300 rounded-2xl p-5 text-center text-sm text-zinc-500 absolute bottom-5 z-20">
                    This person has removed their account. You can still read your messages.
                </p>
            ) : (
                <MessageInput roomId={activeChat.roomId} editing={editing} onEdit={handleEdit} onSend={handleSend} />
            )}

            {messageForTask && (
                <CreateTaskDialog
                    key={messageForTask._id}
                    message={messageForTask}
                    chatMembers={activeChat?.allMembers ?? []}
                    onClose={panels.close}
                />
            )}
            <TaskPanel taskId={panels.taskId} onClose={panels.close} />
        </section>
    );
};

export default ChatWindow;
