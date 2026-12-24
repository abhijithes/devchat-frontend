import { jwtDecode } from "jwt-decode";
import type { SignedInUser } from "../types/user";

const TOKEN = "token";
const USER = "DEV_CHATX_USER_URD";

export const getToken = (): string | null => localStorage.getItem(TOKEN) || null;

export const getUserPublicInfo = (): SignedInUser | null => {
  const userData = localStorage.getItem(USER);
  return userData ? JSON.parse(userData) : null;
};

export const setUserPublicInfo = (data: SignedInUser): void => {
  localStorage.setItem(USER, JSON.stringify(data));
};

/** Keeps a new session. */
export const saveSession = (token: string, user: SignedInUser): void => {
  localStorage.setItem(TOKEN, token);
  setUserPublicInfo(user);
};

export const removeToken = (): void => {
  localStorage.removeItem(TOKEN);
  localStorage.removeItem(USER);
};

/** Your id. Browsers that signed in long ago have a saved user without one, so then it comes from the session. */
export const getMyId = (): string | undefined => {
  const id = getUserPublicInfo()?.id;
  const token = getToken();
  if (id || !token) return id;
  try {
    return jwtDecode<{ id?: string }>(token).id;
  } catch {
    return undefined;
  }
};
