import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import BoardPanel from "../../components/board/BoardPanel";
import { useBoardNews } from "../../components/board/useBoards";
import SpokenTextDialog from "../../components/call-notes/SpokenTextDialog";
import ChatHeader from "../../components/chat-window/ChatHeader";
import ChatTimeline from "../../components/chat-window/ChatTimeline";
import FloatingButtons from "../../components/chat-window/FloatingButtons";
import ForwardDialog from "../../components/chat-window/ForwardDialog";
import MessageInput, { type NewMessage } from "../../components/chat-window/MessageInput";
import { distanceToBottom, NEAR_BOTTOM_PX } from "../../components/chat-window/scrolling";
import TypingIndicator from "../../components/chat-window/TypingIndicator";
import { useChatMessages } from "../../components/chat-window/useChatMessages";
import { useChatPanels } from "../../components/chat-window/useChatPanels";
import { changeMessages, withTask } from "../../components/chat-window/messageCache";
import { quoteOf } from "../../components/chat-window/messagePreview";
import { useJumpToMessage } from "../../components/chat-window/useJumpToMessage";
import { useEditMessage } from "../../components/chat-window/useMessageActions";
import { useSendMessage } from "../../components/chat-window/useSendMessage";
import { useTypingUsers } from "../../components/chat-window/useTyping";
import { useUnreadMention } from "../../components/chat-window/useUnreadMention";
import { LeftMessageSkeleton, RightMessageSkeleton } from "../../components/chats/MessageSkeletons";
import Spinner from "../../components/loaders/Spinner";
import CreateTaskDialog from "../../components/message-task/CreateTaskDialog";
import { startFromCall, startFromMessage } from "../../components/message-task/messageToTask";
import TaskPanel from "../../components/message-task/TaskPanel";
import { useManagedProjects } from "../../components/message-task/useManagedProjects";
import { MessageSounds } from "../../constant/audio-files";
import type { CallRecord, Message } from "../../constant/messages";
import { useCall } from "../../contexts/CallContext";
import { useUsersInChat } from "../../contexts/chatListContext";
import { findMentions, mentionable } from "../../utils/mentions";
import { prefersLessMotion } from "../../utils/motion";
import { getUserPublicInfo } from "../../utils/token";

// Further up than this, a button leads back down.
const AWAY_PX = 400;

const ChatWindow = () => {
    const { activeChat, onlineUsers } = useUsersInChat();
    const roomId = activeChat?.roomId;
    const { startCall } = useCall();
    const queryClient = useQueryClient();

    const chatMessages = useChatMessages(roomId);
    const { messages, calls, isLoading, isFetchingOlder, hasOlder, loadOlder } = chatMessages;
    const typing = useTypingUsers(roomId);
    useBoardNews(roomId);
    const [sendSound] = useState(() => new Audio(MessageSounds.sent));
    const { outbox, send, retry, discard } = useSendMessage(roomId, () => {
        sendSound.play().catch((err) => console.error(err));
    });
    const { mutate: editMessage } = useEditMessage();
    const [editing, setEditing] = useState<Message | null>(null);
    const [, setParams] = useSearchParams();
    const { state } = useLocation();

    // Looked up each time, so its words are never old. When it is deleted, what was written stays.
    const [replyingToId, setReplyingToId] = useState<string | null>(null);
    const answered = messages.find(({ _id }) => _id === replyingToId);
    const replyingTo = useMemo(() => (answered ? quoteOf(answered) : null), [answered]);

    const listRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    const isFirstScroll = useRef(true);
    // Set after sending, to go down to the new message from anywhere.
    const isGoingDown = useRef(false);
    const [isAway, setIsAway] = useState(false);

    useEffect(() => {
        isFirstScroll.current = true;
        setEditing(null);
        setReplyingToId(null);
        setIsAway(false);
    }, [roomId]);

    // To the newest message: at once when a chat opens, and after that only for someone who is near it
    useEffect(() => {
        const list = listRef.current;
        if (!list) return;

        if (isFirstScroll.current && (messages.length > 0 || calls.length > 0)) {
            bottomRef.current?.scrollIntoView();
            isFirstScroll.current = false;
        } else if (isGoingDown.current || distanceToBottom(list) < NEAR_BOTTOM_PX) {
            isGoingDown.current = false;
            bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, calls, outbox, typing, replyingToId]);

    // After the effect above, so that a link to one message wins over the newest one.
    const highlightedId = useJumpToMessage(roomId, chatMessages);
    const unread = useUnreadMention(activeChat, messages, listRef);
    const { people, canCallEveryone } = mentionable(activeChat, getUserPublicInfo()?.id);

    const canCreateTasks = useManagedProjects().length > 0;
    const panels = useChatPanels();
    const messageForTask = canCreateTasks && messages.find(({ _id }) => _id === panels.messageId);
    const callForTask = canCreateTasks && calls.find(({ notes }) => notes?.suggestions.some(({ _id }) => _id === panels.suggestionId));
    const suggestedTask = callForTask && callForTask.notes?.suggestions.find(({ _id }) => _id === panels.suggestionId);
    const messageToForward = messages.find(({ _id }) => _id === panels.forwardId);

    // At the top, older messages are loaded above the ones that are in view.
    const handleScroll = async () => {
        const list = listRef.current;
        if (list) setIsAway(distanceToBottom(list) > AWAY_PX);
        unread.look();
        if (!list || list.scrollTop !== 0 || !hasOlder || isFetchingOlder) return;

        const heightBefore = list.scrollHeight;
        await loadOlder();
        requestAnimationFrame(() => {
            list.scrollTop = list.scrollHeight - heightBefore;
        });
    };

    const handleSend = (message: NewMessage) => {
        if (!roomId) return;
        isGoingDown.current = true;
        const mentions = message.messageType === "text" && findMentions(message.text, people, canCallEveryone);
        send({ roomId, ...message, ...mentions, ...(replyingTo && { replyTo: replyingTo }) });
        setReplyingToId(null);
    };

    /** Something that the app writes for this person, such as the link to a whiteboard. */
    const sendText = (text: string) => {
        if (roomId) send({ roomId, text, files: [], messageType: "text" });
    };

    const handleReply = ({ _id }: Message) => {
        setEditing(null);
        setReplyingToId(_id);
    };

    const startEditing = (message: Message) => {
        setReplyingToId(null);
        setEditing(message);
    };

    // As in a link to it, which useJumpToMessage follows. A panel that is open stays.
    const openMessage = (messageId: string) =>
        setParams((old) => {
            old.set("message", messageId);
            return old;
        }, { replace: true, state });

    const goToMention = () => {
        if (unread.mentionId) openMessage(unread.mentionId);
        unread.clear();
    };

    const goDown = () => bottomRef.current?.scrollIntoView({ behavior: prefersLessMotion() ? "auto" : "smooth" });

    const handleEdit = (text: string) => {
        const mentions = editing?.messageType === "text" && findMentions(text, people, canCallEveryone);
        if (editing) editMessage({ id: editing._id, roomId: editing.roomId, text, ...mentions });
        setEditing(null);
    };

    const handleRedial = (call: CallRecord) => {
        if (activeChat && activeChat.type !== "group") startCall(activeChat.user, activeChat.roomId, call.kind);
    };

    const canWrite = !!activeChat && (activeChat.type === "group" || !activeChat.user.removed);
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
                className={`w-full h-full px-2 sm:pr-5 sm:pl-0 overflow-x-hidden overflow-y-auto flex flex-col mt-0 pt-8 ${
                    replyingTo ? "pb-48" : "pb-32"
                }`}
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
                        isGroup={activeChat?.type === "group"}
                        onReply={handleReply}
                        onForward={({ _id }) => panels.forward(_id)}
                        onOpenMessage={openMessage}
                        onEditMessage={startEditing}
                        onRetry={retry}
                        onDiscard={discard}
                        onRedial={handleRedial}
                        canCreateTasks={canCreateTasks}
                        onCreateTask={({ _id }) => panels.createTask(_id)}
                        onOpenTask={panels.openTask}
                        onAddTask={panels.addTask}
                        onReadCall={panels.readCall}
                        highlightedId={highlightedId}
                    />
                )}
                <TypingIndicator users={typing} show={typing.length !== 0} />
                <div ref={bottomRef}></div>
            </div>

            {!activeChat ? null : !canWrite ? (
                <p className="inset-x-2 md:inset-x-0 bg-white border border-zinc-300 rounded-2xl p-5 text-center text-sm text-zinc-500 absolute bottom-5 z-20">
                    This person has removed their account. You can still read your messages.
                </p>
            ) : (
                <MessageInput
                    roomId={activeChat.roomId}
                    editing={editing}
                    onEdit={handleEdit}
                    replyingTo={replyingTo}
                    onCancelReply={() => setReplyingToId(null)}
                    onSend={handleSend}
                    people={people}
                    canCallEveryone={canCallEveryone}
                    above={
                        (unread.mentionId || isAway) && (
                            <FloatingButtons
                                onGoToMention={unread.mentionId ? goToMention : undefined}
                                onGoDown={isAway ? goDown : undefined}
                            />
                        )
                    }
                />
            )}

            {messageForTask && (
                <CreateTaskDialog
                    key={messageForTask._id}
                    start={startFromMessage(messageForTask)}
                    chatMembers={activeChat?.allMembers ?? []}
                    onCreated={(id) => changeMessages(queryClient, messageForTask.roomId, withTask(messageForTask._id, { id }))}
                    onClose={panels.close}
                />
            )}
            {callForTask && callForTask.notes && suggestedTask && !suggestedTask.task && (
                <CreateTaskDialog
                    key={suggestedTask._id}
                    start={startFromCall(suggestedTask, callForTask.notes._id, callForTask.startedAt)}
                    chatMembers={activeChat?.allMembers ?? []}
                    onCreated={() => queryClient.invalidateQueries({ queryKey: ["callLogs", callForTask.roomId] })}
                    onClose={panels.close}
                />
            )}
            {panels.callTextId && <SpokenTextDialog key={panels.callTextId} notesId={panels.callTextId} onClose={panels.close} />}
            {messageToForward && (
                <ForwardDialog key={messageToForward._id} message={messageToForward} onClose={panels.close} />
            )}
            {activeChat && panels.boardId && (
                <BoardPanel
                    chat={activeChat}
                    boardId={panels.boardId}
                    onSwitch={panels.switchBoard}
                    onClose={panels.close}
                    onSend={canWrite ? sendText : undefined}
                />
            )}
            <TaskPanel taskId={panels.taskId} onClose={panels.close} />
        </section>
    );
};

export default ChatWindow;
