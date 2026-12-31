import type { BaseUserInfo } from "../constant/types";
import type { ChatsListType } from "../types/chat";
import { getUserPublicInfo } from "./token";

/** Everyone in the chat, this person too. The members of a private chat are only the other one. */
export const chatPeople = ({ allMembers }: ChatsListType): BaseUserInfo[] => {
    const me = getUserPublicInfo();
    return !me || allMembers.some(({ _id }) => _id === me.id) ? allMembers : [...allMembers, { ...me, _id: me.id }];
};
