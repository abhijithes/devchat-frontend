import { useSyncExternalStore } from "react";

const STORAGE_KEY = "chatSidebarExpanded";
const CHANGED = "sidebarPreferenceChanged";

const isExpanded = () => localStorage.getItem(STORAGE_KEY) === "true";

const subscribe = (onChange: () => void) => {
    window.addEventListener(CHANGED, onChange);
    return () => window.removeEventListener(CHANGED, onChange);
};

/** Whether the chat list on desktop shows names, or only pictures. Kept in the browser. */
export const useSidebarExpanded = () => useSyncExternalStore(subscribe, isExpanded);

export const setSidebarExpanded = (expanded: boolean) => {
    localStorage.setItem(STORAGE_KEY, String(expanded));
    window.dispatchEvent(new Event(CHANGED));
};
