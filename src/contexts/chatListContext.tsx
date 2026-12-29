import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getChatsList } from "../services/chat-service";
import type { ChatsListType, ServerChat } from "../types/chat";
import { getToken } from "../utils/token";

interface UsersInChatContextType {
  usersInChat: ChatsListType[];
  /** The chat that is open. */
  activeChat: ChatsListType | null;
  setActiveChat: (chat: ChatsListType | null) => void;
  onlineUsers: string[];
  setOnlineUsers: (ids: string[]) => void;
  /** The first load of the chat list: still running, or failed. */
  isLoadingChats: boolean;
  isChatListError: boolean;
}

const UsersInChatContext = createContext<UsersInChatContextType | null>(null);

const toChatList = (chats: ServerChat[]): ChatsListType[] =>
  chats.flatMap(({ _id, members, admins, unreadCount, hasUnread, unreadMention, type, name, lastMessage, lastMessageTime }) =>
    members?.length
      ? [{ roomId: _id, user: members[0], allMembers: members, admins, unreadCount, hasUnread, unreadMention, type, name, lastMessage, lastMessageTime }]
      : [],
  );

export const UsersInChatProvider = ({ children }: { children: ReactNode }) => {
  const [usersInChat, setUsersInChat] = useState<ChatsListType[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [activeChat, setActiveChat] = useState<ChatsListType | null>(null);

  const { data: chats, isPending, isError } = useQuery({
    queryKey: ["chatList"],
    queryFn: getChatsList,
    enabled: !!getToken(),
  });

  useEffect(() => {
    if (chats) setUsersInChat(toChatList(chats));
  }, [chats]);

  const value = useMemo(
    () => ({
      usersInChat,
      activeChat,
      setActiveChat,
      onlineUsers,
      setOnlineUsers,
      isLoadingChats: isPending,
      isChatListError: isError && !chats,
    }),
    [usersInChat, activeChat, onlineUsers, isPending, isError, chats],
  );

  return <UsersInChatContext.Provider value={value}>{children}</UsersInChatContext.Provider>;
};

export const useUsersInChat = () => {
  const ctx = useContext(UsersInChatContext);
  if (!ctx) throw new Error("useUsersInChat must be used inside UsersInChatProvider");
  return ctx;
};
