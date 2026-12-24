import MessageBox from "../../components/chats/MessageBox";
import { ArrowLeft, Check, Phone, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUsersInChat } from "../../contexts/chatListContext";
import UserIcon from "../../components/userIcon/usericon";
import { getChats, UpdateMessage } from "../../services/chat-service";
import { LeftMessageSkeleton, RightMessageSkeleton } from "../../components/chats/MessageSkeletons";
import { useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import { useSocket } from "../../contexts/SocketBaseContext";
import type { Message } from "../../constant/messages.ts";
import { MessageSounds } from "../../constant/audio-files.ts";
import TypingIndicator from "../../components/chat-window/TypingIndicator.tsx";
import { DropUpMenu } from "../../components/chat-window/drop-up.tsx";
import { markAsRead } from "../../components/chats/services/chat-service.ts";
import { useSnackBar } from "../../components/snack-bar/snack-bar-context.tsx";
import { UploadFiles } from "../../services/upload-service.ts";
import { FilePreview } from "../../components/chat-window/filePreview.tsx";
import GroupIcon from "../../components/userIcon/groupIcon.tsx";
import { QuickSettings } from "../../components/chat-window/Quick-settings.tsx";
import { EmojiPicker } from "../../components/chat-window/EmojiPicker.tsx";
import Spinner from "../../components/loaders/Spinner";
import VoiceRecorder from "../../components/chat-window/VoiceRecorder.tsx";
import { useCall } from "../../contexts/CallContext";
import { ChatLogMessage } from "../../components/call/ChatLogMessage";
import { getCallLogsByRoom } from "../../services/chat-service";
import { putMessage, useSendMessage } from "../../components/chat-window/useSendMessage";

const ChatWindow = () => {
    const navigate = useNavigate();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    const isInitialLoad = useRef(true);
    const [editMessage, setEditMessage] = useState(null);
    const { activeChat, onlineUsers } = useUsersInChat();
    const user = JSON.parse(localStorage.getItem("DEV_CHATX_USER_URD"));
    const queryClient = useQueryClient();
    const { socket } = useSocket();
    const { state: callState, startCall, latestCallLog } = useCall();
    const isCallActive = callState !== "idle" && callState !== "ended";
    const receiveSoundRef = useRef(new Audio(MessageSounds[0]));
    const sendSoundRef = useRef(new Audio(MessageSounds[1]));
    const [FilePreviews, setFilePreviews] = useState([]);
    const [isUserOnline, setIsUserOnline] = useState(false);
    const { showSnackBar } = useSnackBar();
    const [Files, setFiles] = useState([]);
    const [messageType, setMessageType] = useState<"text" | "code" | "voice">("text");
    const containerRef = useRef<HTMLDivElement>(null);
    const [hasInput, setHasInput] = useState(false);
    const [isRecording, setIsRecording] = useState(false);

    const typingTimeoutRef = useRef(null);
    const isTypingRef = useRef(false);
    const [typing, setTyping] = useState([]);
    const { data, isLoading, isFetchingNextPage, fetchNextPage, hasNextPage } = useInfiniteQuery({
        queryKey: ["messages", activeChat?.roomId],
        queryFn: async ({ pageParam }) => {
            const roomId = activeChat?.roomId;
            if (!roomId) return [];
            const response = await getChats(roomId, pageParam);
            return response?.data || [];
        },
        initialPageParam: null,
        getNextPageParam: (LastPage) => (LastPage.hasMore ? LastPage.nextCursor : undefined),
        enabled: !!activeChat?.roomId,
    });

    const { outbox, send, retry, discard } = useSendMessage(activeChat?.roomId, () => {
        sendSoundRef.current.play().catch((err) => console.error(err));
    });

    const {
        data: callLogsData,
        error: callLogsError,
        hasNextPage: hasOlderCalls,
        isFetching: isFetchingCalls,
        fetchNextPage: fetchOlderCalls,
    } = useInfiniteQuery({
        queryKey: ["callLogs", activeChat?.roomId],
        queryFn: async ({ pageParam }) => {
            const roomId = activeChat?.roomId;
            if (!roomId) return { callLogs: [], nextCursor: null, hasMore: false };
            const response = await getCallLogsByRoom(roomId, pageParam);
            return response?.data || { callLogs: [], nextCursor: null, hasMore: false };
        },
        initialPageParam: null,
        // The server before December 2026 sends a cursor without "_", which leads to the same calls again.
        getNextPageParam: (LastPage) =>
            LastPage.hasMore && LastPage.nextCursor?.includes("_") ? LastPage.nextCursor : undefined,
        enabled: !!activeChat?.roomId,
    });

    // Refetch call logs when a new call ends in this room
    useEffect(() => {
        if (!latestCallLog || !activeChat?.roomId) return;
        if (latestCallLog.roomId === activeChat.roomId) {
            queryClient.invalidateQueries({ queryKey: ["callLogs", activeChat.roomId] });
        }
    }, [latestCallLog, activeChat?.roomId, queryClient]);

    useEffect(() => {
        if (callLogsError) {
            console.error("[CallLogs] Error:", callLogsError);
        }
    }, [callLogsError]);

    const callLogs = useMemo(
        () =>
            callLogsData?.pages
                ?.slice()
                .reverse()
                .flatMap((page) => page.callLogs ?? []) ?? [],
        [callLogsData],
    );

    const messages = useMemo(
        () =>
            data?.pages
                ?.slice()
                .reverse()
                .flatMap((page) => page.messages ?? []) ?? [],
        [data],
    );

    // Calls are loaded as far back as the messages are, and shown no further back than that.
    const shownSince = hasNextPage && messages.length > 0 ? new Date(messages[0].createdAt).getTime() : 0;
    const shownCalls = useMemo(
        () => callLogs.filter((call) => new Date(call.endedAt).getTime() >= shownSince),
        [callLogs, shownSince],
    );
    useEffect(() => {
        if (hasOlderCalls && !isFetchingCalls && shownCalls.length === callLogs.length) fetchOlderCalls();
    }, [hasOlderCalls, isFetchingCalls, shownCalls, callLogs, fetchOlderCalls]);

    // Infinite scroll handler
    const handleScroll = async () => {
        const el = containerRef.current;
        if (!el) return;

        if (el.scrollTop === 0 && hasNextPage && !isFetchingNextPage) {
            const prevHeight = el.scrollHeight;

            await fetchNextPage();

            requestAnimationFrame(() => {
                el.scrollTop = el.scrollHeight - prevHeight;
            });
        }
    };
    const updateMutation = useMutation<any, any, { id: string; text: string; roomId: string }>({
        mutationFn: UpdateMessage,

        onMutate: async ({ id, text, roomId }) => {
            await queryClient.cancelQueries({
                queryKey: ["messages", roomId],
            });

            const previousData = queryClient.getQueryData(["messages", roomId]);

            queryClient.setQueryData(["messages", roomId], (oldData: any) => {
                if (!oldData || !Array.isArray(oldData.pages)) {
                    return oldData;
                }

                const pages = oldData.pages.map((page) => ({
                    ...page,
                    messages: page.messages.map((msg) => (msg._id === id ? { ...msg, text, isEdited: true } : msg)),
                }));

                return { ...oldData, pages };
            });

            return { previousData };
        },

        onError: (_err, variables, context: { previousData?: any } | undefined) => {
            if (context?.previousData) {
                queryClient.setQueryData(["messages", variables.roomId], context.previousData);
            }
            showSnackBar("The message couldn't be changed. Please try again.", "error", 3000);
        },

        onSuccess: (_data, variables) => {
            // The new server ignores this and tells the others itself. Remove it once that one is live.
            socket.emit("edit_message", variables);
        },

        onSettled: () => {
            setEditMessage(null);
        },
    });

    const handleTyping = () => {
        // Emit "typing" only if not already typing
        if (!isTypingRef.current) {
            isTypingRef.current = true;
            socket.emit("typing", {
                roomId: activeChat?.roomId,
                userId: user,
            });
        }

        // Reset the timeout on every keypress
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

        typingTimeoutRef.current = setTimeout(() => {
            isTypingRef.current = false;

            socket.emit("stop_typing", {
                roomId: activeChat?.roomId,
                userId: user.id,
            });
        }, 1000);
    };

    const handleSendMessage = async () => {
        const text = textareaRef.current?.value.trim() || "";
        if (!text && Files.length === 0) return;

        if (editMessage) {
            updateMutation.mutate({
                id: editMessage._id,
                text,
                roomId: activeChat?.roomId,
            });
        } else {
            send({ roomId: activeChat?.roomId, files: Files, text, messageType });
            setFilePreviews([]);
            setFiles([]);
        }

        textareaRef.current.value = "";
        textareaRef.current.style.height = "auto";
        setHasInput(Files.length > 0);
    };

    const handleStartEditMessage = (message) => {
        setEditMessage(message);
        textareaRef.current.value = message.text;
        setHasInput(!!message.text.trim());
        textareaRef.current.focus();
        autoResize();
    };

    useEffect(() => {
        if (!socket || !activeChat?.roomId) return;

        const { roomId } = activeChat;
        const markRead = () => {
            markAsRead(roomId).catch((err) => console.error("Could not mark the messages as read:", err));
        };
        markRead();

        const changeMessages = (roomId: string, change: (messages: any[]) => any[]) =>
            queryClient.setQueryData(["messages", roomId], (oldData: any) => {
                if (!oldData || !Array.isArray(oldData.pages)) return oldData;
                return {
                    ...oldData,
                    pages: oldData.pages.map((page) => ({ ...page, messages: change(page.messages) })),
                };
            });

        // A new message, also one of your own from another tab or device
        const onMessage = (message) => {
            putMessage(queryClient, message);
            if (message.senderId?._id === user.id) return;
            receiveSoundRef.current.play().catch((err) => console.error(err));
            markRead();
        };

        const onUpdated = ({ id, text, roomId }) =>
            changeMessages(roomId, (messages) =>
                messages.map((msg) => (msg._id === id ? { ...msg, text, isEdited: true } : msg)),
            );

        const onDeleted = ({ _id, roomId }) =>
            changeMessages(roomId, (messages) => messages.filter((msg) => msg._id !== _id));

        const onRead = ({ userId, roomId }) =>
            changeMessages(roomId, (messages) =>
                messages.map((msg) =>
                    msg.readby?.includes(userId) ? msg : { ...msg, readby: [...(msg.readby ?? []), userId] },
                ),
            );

        const onTyping = ({ user }) =>
            setTyping((prev) => (prev.some((other) => other.id === user.id) ? prev : [...prev, user]));
        const onStopTyping = ({ user }) => setTyping((prev) => prev.filter((other) => other.id !== user));

        const listeners = {
            connect: markRead,
            receive_message: onMessage,
            message_updated: onUpdated,
            message_deleted: onDeleted,
            messages_read: onRead,
            typing: onTyping,
            stop_typing: onStopTyping,
        };
        for (const [event, listener] of Object.entries(listeners)) socket.on(event, listener);
        return () => {
            for (const [event, listener] of Object.entries(listeners)) socket.off(event, listener);
        };
    }, [socket, activeChat?.roomId]);

    // Reset initial load flag when switching chats
    useEffect(() => {
        isInitialLoad.current = true;
        setTyping([]);
        setEditMessage(null);
    }, [activeChat?.roomId]);

    // Auto-scroll to bottom on initial load and when new messages arrive (only if near bottom)
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;

        if (isInitialLoad.current && (messages.length > 0 || callLogs.length > 0)) {
            // Initial load: scroll to bottom instantly
            bottomRef.current?.scrollIntoView();
            isInitialLoad.current = false;
            return;
        }

        const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 200;
        if (isNearBottom) {
            bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, callLogs, outbox, typing]);

    const autoResize = () => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = "auto";
        el.style.height = `${el.scrollHeight}px`;
    };

    const fileuploudMutation = useMutation({
        mutationFn: UploadFiles,
        onSuccess: (data) => {
            const normalized = data.files.map((f) => ({
                ...f,
                type: f.url.match(/\.(jpg|jpeg|png|webp|gif)$/i) ? "image" : "document",
            }));

            setFiles((prev) => [...prev, ...normalized]);
        },
        onError: (_err, files) => {
            // Without this, the message would go out without the files.
            setFilePreviews((prev) => prev.filter((file) => !files.includes(file)));
            setHasInput(!!textareaRef.current?.value.trim() || Files.length > 0);
            showSnackBar("The files couldn't be uploaded. Please try again.", "error", 3000);
        },
    });

    const handleFileSelect = async (file) => {
        if (FilePreviews.length + file.length > 4) {
            showSnackBar("You can upload a maximum of 4 Files at a time.", "error", 3000);
            return;
        }
        const PreviewFiles = [...(FilePreviews || []), ...file];

        setFilePreviews(PreviewFiles);
        setHasInput(true);
        fileuploudMutation.mutate(file);
    };

    const removeFile = (index: number) => {
        setFilePreviews((prev) => {
            const next = prev.filter((_, i) => i !== index);
            return next;
        });
        setFiles((prev) => {
            const next = prev.filter((_, i) => i !== index);
            setHasInput(!!textareaRef.current?.value.trim() || next.length > 0);
            return next;
        });
    };

    const handleVoiceComplete = async (blob: Blob, duration: number, waveform: number[]) => {
        try {
            // Upload directly — bypass fileuploudMutation to avoid its onSuccess
            // overwriting type or conflicting with the per-call callback
            const file = new File([blob], `voice-${Date.now()}.webm`, { type: "audio/webm" });
            const data = await UploadFiles([file]);

            const audioFile = data.files.map((f) => ({
                ...f,
                type: "audio" as const,
                duration,
                waveform,
            }));

            send({ roomId: activeChat?.roomId, files: audioFile, text: "", messageType: "voice" });
        } catch (err) {
            console.error("[Voice] Upload or send failed:", err);
            showSnackBar("Failed to send voice message.", "error", 3000);
        }
    };

    const handleEmojiSelect = (emoji: string) => {
        const textarea = textareaRef.current;
        if (!textarea) return;

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const value = textarea.value;

        textarea.value = value.slice(0, start) + emoji + value.slice(end);
        textarea.selectionStart = textarea.selectionEnd = start + emoji.length;
        textarea.focus();
        autoResize();
    };

    const handlekeydown = (e) => {
        if (e.key !== "Enter") return;
        if (window.innerWidth < 720) return;
        else {
            if (e.shiftKey) return;
            handleSendMessage();
            e.preventDefault();
        }
    };

    useMemo(() => {
        if (onlineUsers?.includes(activeChat?.user._id)) {
            setIsUserOnline(true);
        } else {
            setIsUserOnline(false);
        }
    }, [onlineUsers, activeChat]);

    const handleRedial = (call: any) => {
        if (!activeChat) return;
        // For 1:1 chats, start call with the other chat participant
        if (activeChat.type !== "group" && activeChat.user) {
            startCall(activeChat.user, activeChat.roomId, call.kind || "audio");
        }
    };

    return (
        <section className="w-full h-full overflow-auto flex flex-col relative">
            {/* Header */}
            {activeChat ? (
                activeChat.type == "group" ? (
                    <div className="flex  items-center justify-between gap-2 md:gap-4  border-b border-zinc-300 py-2 md:py-3">
                        <div className=" flex  items-center gap-2 md:gap-4  ">
                            <button
                                onClick={() => navigate("/chat")}
                                className="md:hidden p-1 ml-1 rounded-lg hover:bg-zinc-200 transition-colors"
                            >
                                <ArrowLeft size={24} />
                            </button>
                            <GroupIcon groupName={activeChat.name} style="w-11 h-11 md:w-12 md:h-12" />
                            <div className="flex flex-col -gap-1">
                                <div className="flex gap-0 md:gap-2">
                                    <h2 className="text-base md:text-lg font-medium">{activeChat.name}</h2>
                                </div>
                                <p
                                    className={`text-sm md:text-sm ${isUserOnline ? "text-green-600" : "text-gray-500"}`}
                                >
                                    {isUserOnline ? "online" : "offline"}
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            {activeChat.allMembers.map((item, index) => (
                                <UserIcon user={item} key={index} style="w-7 h-7" />
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className=" flex  items-center gap-2  border-b border-zinc-300 py-3 ">
                        <button
                            onClick={() => navigate("/chat")}
                            className="md:hidden p-1 ml-1 rounded-lg hover:bg-zinc-200 transition-colors"
                        >
                            <ArrowLeft size={24} />
                        </button>
                        <UserIcon user={activeChat.user} style="w-11 h-11" />
                        <div className="flex flex-col gap-0">
                            <div className="flex gap-2">
                                <h2 className="text-base font-medium">{activeChat.user.firstName}</h2>
                                <p className="text-base font-medium">{activeChat.user.lastName}</p>
                            </div>
                            <p className={`text-sm ${isUserOnline ? "text-green-600" : "text-gray-500"}`}>
                                {isUserOnline ? "online" : "offline"}
                            </p>
                        </div>
                        <button
                            onClick={() => startCall(activeChat.user, activeChat.roomId)}
                            disabled={!isUserOnline || isCallActive}
                            aria-label="Start voice call"
                            title={
                                !isUserOnline
                                    ? "User is offline"
                                    : isCallActive
                                      ? "A call is already in progress"
                                      : "Start voice call"
                            }
                            className="ml-auto mr-2 p-2 rounded-full text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        >
                            <Phone size={20} />
                        </button>
                    </div>
                )
            ) : (
                <h2 className="text-xl font-semibold">Select a chat to start messaging</h2>
            )}

            {/* Messages */}
            <div
                className="w-full h-full px-2 sm:pr-5 sm:pl-0  overflow-auto flex flex-col mt-0 pt-8 pb-32"
                ref={containerRef}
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

                {isFetchingNextPage && (
                    <div className="flex justify-center py-3">
                        <Spinner />
                    </div>
                )}

                {!isLoading && messages.length + shownCalls.length + outbox.length === 0 ? (
                    <div className="w-full h-full centered text-gray-500">No messages yet. Start the conversation!</div>
                ) : (
                    <ChatTimeline
                        messages={messages}
                        outbox={outbox}
                        callLogs={shownCalls}
                        user={user}
                        onEditMessage={handleStartEditMessage}
                        onRetry={retry}
                        onDiscard={discard}
                        onRedial={handleRedial}
                    />
                )}
                <TypingIndicator users={typing} show={typing.length !== 0} />
                <div ref={bottomRef}></div>
            </div>

            {/* Input Box */}
            {!activeChat ? null : activeChat.type !== "group" && activeChat.user.removed ? (
                <p className="w-[98%] bg-white border border-zinc-300 rounded-2xl p-5 text-center text-sm text-zinc-500 absolute bottom-5 z-20">
                    This person has removed their account. You can still read your messages.
                </p>
            ) : (
            <div className="w-[98%] h-max bg-white/90 backdrop-blur-2xl shadow-xl border border-zinc-300 rounded-2xl flex flex-col items-end p-5 absolute bottom-5 z-20">
                {!isRecording && (
                    <FilePreview
                        FilePreviews={FilePreviews}
                        removeFile={removeFile}
                        isPending={fileuploudMutation.isPending}
                    />
                )}
                <div className="chat-input-btns flex w-full gap-2 items-end">
                    {!isRecording && (
                        <textarea
                            ref={textareaRef}
                            onInput={() => {
                                autoResize();
                                handleTyping();
                                setHasInput(!!textareaRef.current?.value.trim() || Files.length > 0);
                            }}
                            className="w-full outline-none min-h-8 max-h-[30vh] resize-none bg-transparent scrollbar-hide text-black"
                            placeholder="Add message..."
                            onKeyDown={handlekeydown}
                        />
                    )}

                    {!isRecording && (
                        <>
                            <div className="hidden md:block">
                                <EmojiPicker onEmojiSelect={handleEmojiSelect} />
                            </div>
                            <DropUpMenu onFileSelect={handleFileSelect} />
                            <QuickSettings setMessageType={setMessageType} messsageType={messageType} />
                        </>
                    )}

                    {/* VoiceRecorder — hidden when text is typed (send button takes over), always visible during recording */}
                    {(!hasInput || isRecording) && (
                        <VoiceRecorder
                            onRecordingComplete={handleVoiceComplete}
                            onRecordingStateChange={setIsRecording}
                            disabled={fileuploudMutation.isPending || callState !== "idle"}
                        />
                    )}

                    {/* Send button only visible when text is typed or files attached (and not recording) */}
                    {!isRecording && hasInput && (
                        <button
                            disabled={fileuploudMutation.isPending}
                            onClick={handleSendMessage}
                            className="md:!w-max w-16 input-grad-btn centered"
                        >
                            {editMessage ? <Check /> : <Send />}
                        </button>
                    )}
                </div>
            </div>
            )}
        </section>
    );
};

// Merges chat messages and call logs in chronological order (oldest -> newest)
const ChatTimeline = ({
    messages,
    outbox,
    callLogs,
    user,
    onEditMessage,
    onRetry,
    onDiscard,
    onRedial,
}: {
    messages: any[];
    outbox: Message[];
    callLogs: any[];
    user: any;
    onEditMessage: (msg: any) => void;
    onRetry: (msg: Message) => void;
    onDiscard: (msg: Message) => void;
    onRedial: (call: any) => void;
}) => {
    const combined = useMemo(() => {
        const items: Array<{
            type: "message" | "call";
            key: string;
            createdAt: number;
            data: any;
        }> = [];

        for (const msg of messages) {
            const createdAt = new Date(msg.createdAt || msg.updatedAt || 0).getTime();
            items.push({
                type: "message",
                key: `msg-${msg._id}`,
                createdAt,
                data: msg,
            });
        }

        for (const call of callLogs) {
            const createdAt = new Date(call.endedAt || call.createdAt || call.startedAt || 0).getTime();
            // Until December 2026, both sides saved the same call, each with its own _id.
            const key = `call-${call.callId}`;
            if (!items.some((i) => i.key === key)) {
                items.push({
                    type: "call",
                    key,
                    createdAt,
                    data: call,
                });
            }
        }

        items.sort((a, b) => a.createdAt - b.createdAt);

        // Always last: their time comes from this computer, whose clock may be off.
        for (const msg of outbox) {
            items.push({ type: "message", key: `msg-${msg._id}`, createdAt: Number(new Date(msg.createdAt)), data: msg });
        }
        return items;
    }, [messages, callLogs, outbox]);

    return (
        <>
            {combined.map((item, index) => {
                if (item.type === "call") {
                    const call = item.data;
                    const myId = user?.id || user?._id;
                    const callerId =
                        typeof call.callerId === "string" ? call.callerId : call.callerId?._id;
                    return <ChatLogMessage key={item.key} call={call} onRedial={onRedial} isOutgoing={callerId === myId} />;
                }

                const msg = item.data;
                const prev = combined[index - 1];
                const showAvatar =
                    !prev ||
                    prev.type !== "message" ||
                    prev.data.senderId?._id !== msg.senderId?._id;

                return (
                    <div key={item.key}>
                        <MessageBox
                            message={msg}
                            align={msg?.senderId?._id === user.id ? "right" : "left"}
                            onEditMessage={onEditMessage}
                            onRetry={onRetry}
                            onDiscard={onDiscard}
                            showAvatar={showAvatar}
                        />
                    </div>
                );
            })}
        </>
    );
};

export default ChatWindow;
