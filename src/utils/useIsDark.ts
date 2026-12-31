import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
};

/** For parts that don't take their colors from the theme by themselves. */
export const useIsDark = () => useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === "dark");
