import { Outlet, useNavigate, useParams } from "react-router-dom";
import { CollapsedChatRow, ExpandedChatRow, MobileChatRow } from "../components/chats/ChatRow";
import ChatSideBar from "../components/chats/ChatSideBar";
import { useSidebarExpanded } from "../components/chats/sidebarPreference";
import GroupDetails from "../components/group-details/GroupDetails";
import { useGroupDetails } from "../components/group-details/useGroupDetails";
import { SearchAllButton } from "../components/message-search/SearchButton";
import SearchPanel from "../components/message-search/SearchPanel";
import { useMessageSearch } from "../components/message-search/useMessageSearch";
import NotificationOffer from "../components/notifications/NotificationOffer";
import { useUsersInChat } from "../contexts/chatListContext";
import type { ChatsListType } from "../types/chat";
import { useEffect } from "react";

/** Stands in for the chat list when there is nothing to list. */
const EmptyChatList = ({ failed }: { failed: boolean }) => (
    <p className="p-4 text-sm text-center text-zinc-500">
        {failed ? "Your chats couldn't be loaded. Please check your connection and reload the page." : "No chats yet. Press New chat to start one."}
    </p>
);

const ChatLayout: React.FC = () => {
    const navigate = useNavigate();
    const { id: openChatId } = useParams();
    const { usersInChat, activeChat, setActiveChat, onlineUsers, isLoadingChats, isChatListError } = useUsersInChat();
    const sidebarExpanded = useSidebarExpanded();
    const { view: detailsView, open: openDetails, goBack: leaveDetails } = useGroupDetails();
    const openGroup = detailsView && activeChat?.type === "group" ? activeChat : null;
    const { isOpen: isSearching } = useMessageSearch();

    useEffect(() => {
        const openChat = usersInChat.find((chat) => chat.roomId === openChatId) ?? null;
        // They were removed from the open group, or left it in another tab.
        if (!openChat && openChatId && activeChat?.roomId === openChatId) navigate("/chat", { replace: true });
        setActiveChat(openChat);
    }, [openChatId, usersInChat, activeChat, setActiveChat, navigate]);

    // Leaving the chats closes the open one. Otherwise the server takes its
    // messages as seen here, and no notification is sent for them.
    useEffect(() => () => setActiveChat(null), [setActiveChat]);

    const rowProps = (chat: ChatsListType) => ({
        chat,
        isOnline: onlineUsers.includes(chat.user._id),
        isOpen: chat.roomId === openChatId,
        onOpen: () => {
            // The number of unread messages goes at once. The server hears it from the open chat.
            chat.hasUnread = false;
            navigate(`/chat/${chat.roomId}`);
        },
    });

    const isMobileView = !openChatId;
    const isEmpty = !isLoadingChats && usersInChat.length === 0;

    return (
        <div className="w-full h-screen flex flex-col md:flex-row md:items-center overflow-hidden">
            {/* New chat and settings: a row above the list on phones, the left sidebar on desktop */}
            <div className="w-full md:w-max md:h-screen shrink-0 bg-white pt-14 md:pt-0">
                <ChatSideBar />
            </div>

            {/* The open chat. There is only one, or every message would arrive twice.
                On phones it slides in over the list, on desktop it is the middle column. */}
            <main
                className={`fixed inset-0 z-40 bg-zinc-100 pt-14 transition-transform duration-300 ease-in-out ${
                    isMobileView ? "translate-x-full" : "translate-x-0"
                } md:static md:z-auto md:translate-none md:transition-none md:h-screen md:flex-1 md:min-w-0 md:p-6 md:pt-14 md:pb-3 md:overflow-y-auto`}
            >
                <Outlet />
            </main>

            {openGroup && detailsView && (
                <GroupDetails chat={openGroup} view={detailsView} onOpen={openDetails} onBack={leaveDetails} />
            )}

            {isSearching && <SearchPanel />}

            {/* Mobile: chat list as main view */}
            <div
                className={`md:hidden w-full flex-1 min-h-0 bg-white flex flex-col overflow-hidden ${
                    !isMobileView ? "hidden" : ""
                }`}
            >
                <SearchAllButton className="mx-4 mb-2" />
                <NotificationOffer className="mx-4 mb-2" />
                <div className="flex-1 overflow-y-auto no-scrollbar">
                    {isEmpty && <EmptyChatList failed={isChatListError} />}
                    {isLoadingChats
                        ? /* Mobile Skeleton Loader */
                          Array.from({ length: 8 }).map((_, index) => (
                              <div
                                  key={index}
                                  className="flex items-center gap-3 px-4 py-2 animate-pulse"
                              >
                                  {/* Avatar skeleton */}
                                  <div className="w-14 h-14 rounded-full bg-zinc-200 shrink-0" />
                                  {/* Text skeleton */}
                                  <div className="flex-1 min-w-0 space-y-2">
                                      <div className="flex items-center justify-between">
                                          <div className="h-4 bg-zinc-200 rounded w-1/3" />
                                          <div className="h-3 bg-zinc-200 rounded w-10 ml-2" />
                                      </div>
                                      <div className="h-3 bg-zinc-200 rounded w-2/3" />
                                  </div>
                              </div>
                          ))
                        : usersInChat.map((chat) => <MobileChatRow key={chat.roomId} {...rowProps(chat)} />)}
                </div>
            </div>

            {/* Right Sidebar - desktop only. The group details and the search take its place. */}
            <aside
                className={`hidden md:flex ${openGroup || isSearching ? "lg:hidden" : ""} h-full flex-col overflow-hidden transition-all duration-300 ease-in-out  no-scrollbar ${
                    sidebarExpanded ? "w-80 md:pt-24 p-3" : "w-[6vw] md:pt-24"
                }`}
            >
                <SearchAllButton isNarrow={!sidebarExpanded} className={sidebarExpanded ? "mb-2.5" : "ml-5 mb-4"} />
                {sidebarExpanded && <NotificationOffer className="mb-2.5" />}
                {/* Chat list */}
                <div className="flex-1 overflow-y-auto no-scrollbar">
                    {isEmpty && <EmptyChatList failed={isChatListError} />}
                    {isLoadingChats ? (
                        sidebarExpanded ? (
                            /* ===== Desktop Expanded Skeleton ===== */
                            Array.from({ length: 10 }).map((_, index) => (
                                <div
                                    key={index}
                                    className="flex items-center gap-3 rounded-lg p-2 animate-pulse"
                                >
                                    {/* Avatar skeleton */}
                                    <div className="w-11 h-11 rounded-full bg-zinc-200 shrink-0" />
                                    {/* Text skeleton */}
                                    <div className="flex-1 min-w-0 space-y-2">
                                        <div className="h-3.5 bg-zinc-200 rounded w-1/3" />
                                        <div className="h-3 bg-zinc-200 rounded w-2/3" />
                                    </div>
                                </div>
                            ))
                        ) : (
                            /* ===== Desktop Collapsed Skeleton ===== */
                            Array.from({ length: 10 }).map((_, index) => (
                                <div
                                    key={index}
                                    className="w-max h-max mb-4 ml-5 p-[0.10px] flex justify-center rounded-full animate-pulse"
                                >
                                    <div className="w-14 h-14 rounded-full bg-zinc-200" />
                                </div>
                            ))
                        )
                    ) : (
                        usersInChat.map((chat) =>
                            sidebarExpanded ? (
                                <ExpandedChatRow key={chat.roomId} {...rowProps(chat)} />
                            ) : (
                                <CollapsedChatRow key={chat.roomId} {...rowProps(chat)} />
                            ),
                        )
                    )}
                </div>
            </aside>
        </div>
    );
};

export default ChatLayout;
