import type { ChatsListType } from "../types/chat";
import { fullName } from "./fullName";

/** The other person in a private chat, or the name of the group. */
export const chatName = (chat: ChatsListType) => (chat.type === "private" ? fullName(chat.user) : chat.name || "Group");
