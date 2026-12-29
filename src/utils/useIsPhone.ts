import { useSyncExternalStore } from "react";

// The same width as "md" in Tailwind
const PHONE_WIDTH = 768;

const subscribe = (onChange: () => void) => {
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
};

/** For what a phone does differently. For what only looks different, use "md:" in the classes. */
export const useIsPhone = () => useSyncExternalStore(subscribe, () => window.innerWidth < PHONE_WIDTH);
