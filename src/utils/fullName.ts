import type { BaseUserInfo } from "../constant/types";

/** "Ben Roy", or only "Ben" */
export const fullName = ({ firstName, lastName }: BaseUserInfo) => `${firstName} ${lastName ?? ""}`.trim();
