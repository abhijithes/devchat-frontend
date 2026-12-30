import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import { useSnackBar } from "../components/snack-bar/snack-bar-context";
import { NotificationSounds } from "../constant/audio-files";
import { socket_url } from "../constant/constant";
import { getNotifications } from "../services/notification-service";
import type { Notification } from "../types/notification";
import { isLeftToPhone, isLooking, ownPushAddress, watchLooking } from "../utils/looking";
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

// Long enough for the new token to arrive after a password change
const RECONNECT_MS = 2000;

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

    // The server notifies the phone while nobody looks at DevChat. See src/utils/looking.ts.
    let endpoint: string | undefined;
    const tellIfLooking = () => {
      if (!socket.connected) return;
      socket.emit("looking", { isLooking: isLooking(), endpoint });
      ownPushAddress()
        .then((found) => {
          if (found === endpoint) return;
          endpoint = found;
          if (socket.connected) socket.emit("looking", { isLooking: isLooking(), endpoint });
        })
        .catch((error) => console.error("Could not read the push subscription:", error));
    };

    // Also runs after every lost connection. The server then knows nothing about
    // the chat that is open here, and nothing that was sent meanwhile arrived.
    const onConnect = () => {
      const userId = getUserPublicInfo()?.id;
      if (userId) socket.emit("register", userId);
      // Before the open chat is joined again, so that it isn't taken for watched.
      tellIfLooking();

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
      const isMention = data.type === "mention";
      const isMessage = isMention || data.message.includes("message");
      if (sound && !(isMessage && isLeftToPhone())) {
        sound.currentTime = 0;
        sound.play().catch(() => {
          // Browsers can block sound until something was pressed.
        });
      }

      const { _id, email, profilePicture } = data.senderId;
      const sender = { _id, email, firstName: email, lastName: email, profilePicture };
      if (isMention) showSnackBar(data.message, "mention", 5500, sender, navigationPath, data.detail);
      else showSnackBar(slug, "drop-notification", 4500, sender, navigationPath);

      if (data.message.includes("task")) queryClient.invalidateQueries({ queryKey: ["taskDetails"] });
      if (isMessage) reloadChatList();
    };

    // A group was renamed, or its members changed. It may be one this person is new in or out of.
    const onChatListChanged = () => queryClient.invalidateQueries({ queryKey: ["chatList"] });

    // The server closes the connection when this account's password changed or the account was
    // removed. The tab where it changed, and the others beside it, have a new session by then.
    let retry: ReturnType<typeof setTimeout>;
    const onDisconnect = (reason: string) => {
      if (reason !== "io server disconnect") return;
      retry = setTimeout(() => getToken() && socket.connect(), RECONNECT_MS);
    };

    // Everywhere else the session is over. The next request finds that out and opens the login page.
    const onRefused = (error: { data?: { code?: string } }) => {
      if (error.data?.code) queryClient.invalidateQueries({ queryKey: ["notifications"] });
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onRefused);
    socket.on("online_users", setOnlineUsers);
    socket.on("get_notification", onNotification);
    socket.on("chat_list_changed", onChatListChanged);

    // Read for every new connection, because the token can change while the app is open.
    socket.auth = (send) => send({ token: getToken() });
    if (getToken()) socket.connect();
    const stopWatching = watchLooking(tellIfLooking);

    return () => {
      stopWatching();
      clearTimeout(retry);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onRefused);
      socket.off("connect", onConnect);
      socket.off("online_users", setOnlineUsers);
      socket.off("get_notification", onNotification);
      socket.off("chat_list_changed", onChatListChanged);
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
