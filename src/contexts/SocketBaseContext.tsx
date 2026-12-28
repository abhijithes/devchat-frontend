import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import { useSnackBar } from "../components/snack-bar/snack-bar-context";
import { NotificationSounds } from "../constant/audio-files";
import { socket_url } from "../constant/constant";
import { getNotifications } from "../services/notification-service";
import type { Notification } from "../types/notification";
import { throttle } from "../utils/optimize_functions";
import { getToken, getUserPublicInfo } from "../utils/token";
import { useUsersInChat } from "./chatListContext";

interface SocketContextType {
  socket: Socket;
  notifications: Notification[];
  isLoading: boolean;
}

interface NotificationEvent {
  data: Notification;
  slug: string;
  navigationPath: string;
}

const SocketBaseContext = createContext<SocketContextType | undefined>(undefined);

// Disable auto-connect until token attached
const socket: Socket = io(socket_url, {
  transports: ["websocket", "polling"],
  autoConnect: false,
});

/** The sound chosen in the settings, or nothing for "Silent". */
const chosenSound = () => {
  const saved = localStorage.getItem("DEV_CHATS_NOTI_SOUND");
  const chosen = NotificationSounds.find(({ audioId }) => saved !== null && audioId === Number(saved));
  const { src } = chosen ?? NotificationSounds[0];
  return src ? new Audio(src) : null;
};

const SocketBaseProvider = ({ children }: { children: ReactNode }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const { showSnackBar } = useSnackBar();
  const queryClient = useQueryClient();
  const { activeChat, setOnlineUsers } = useUsersInChat();
  const openRoomRef = useRef<string | null>(null);
  const wasConnectedRef = useRef(false);

  const { data, isFetching } = useQuery({
    queryKey: ["notifications"],
    queryFn: getNotifications,
    enabled: !!getToken(),
    gcTime: 0,
  });

  useEffect(() => {
    if (data) setNotifications(data);
  }, [data]);

  // Runs once: everything it names stays the same for as long as the app is open.
  useEffect(() => {
    const sound = chosenSound();
    const reloadChatList = throttle(() => queryClient.invalidateQueries({ queryKey: ["chatList"] }), 3000);

    // Also runs after every lost connection. The server then knows nothing about
    // the chat that is open here, and nothing that was sent meanwhile arrived.
    const onConnect = () => {
      const userId = getUserPublicInfo()?.id;
      if (userId) socket.emit("register", userId);

      if (wasConnectedRef.current) {
        if (openRoomRef.current) socket.emit("join_room", openRoomRef.current);
        queryClient.invalidateQueries({ queryKey: ["messages"] });
        queryClient.invalidateQueries({ queryKey: ["chatList"] });
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
      }
      wasConnectedRef.current = true;
    };

    const onNotification = ({ data, slug, navigationPath }: NotificationEvent) => {
      setNotifications((prev) => [data, ...prev]);
      if (sound) {
        sound.currentTime = 0;
        sound.play().catch(() => {
          // Browsers can block sound until something was pressed.
        });
      }

      const { _id, email, profilePicture } = data.senderId;
      showSnackBar(slug, "drop-notification", 4500, { _id, email, firstName: email, lastName: email, profilePicture }, navigationPath);

      if (data.message.includes("task")) queryClient.invalidateQueries({ queryKey: ["taskDetails"] });
      if (data.message.includes("message")) reloadChatList();
    };

    socket.on("connect", onConnect);
    socket.on("online_users", setOnlineUsers);
    socket.on("get_notification", onNotification);

    const token = getToken();
    if (token) {
      socket.auth = { token };
      socket.connect();
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("online_users", setOnlineUsers);
      socket.off("get_notification", onNotification);
    };
  }, [queryClient, setOnlineUsers, showSnackBar]);

  // JOIN / LEAVE CHAT ROOMS
  useEffect(() => {
    const newRoom = activeChat?.roomId ?? null;
    if (newRoom === openRoomRef.current) return;

    if (openRoomRef.current) socket.emit("leave_room", openRoomRef.current);
    if (newRoom) socket.emit("join_room", newRoom);
    openRoomRef.current = newRoom;
  }, [activeChat?.roomId]);

  const value = useMemo(() => ({ socket, notifications, isLoading: isFetching }), [notifications, isFetching]);
  return <SocketBaseContext.Provider value={value}>{children}</SocketBaseContext.Provider>;
};

const useSocket = () => {
  const ctx = useContext(SocketBaseContext);
  if (!ctx) throw new Error("useSocket must be used within SocketBaseProvider");
  return ctx;
};

export { SocketBaseProvider, useSocket };
