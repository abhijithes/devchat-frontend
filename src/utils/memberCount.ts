import type { ChatsListType } from "../types/chat";

/** "5 members" */
export const memberCount = ({ allMembers }: ChatsListType) =>
    `${allMembers.length} ${allMembers.length === 1 ? "member" : "members"}`;
