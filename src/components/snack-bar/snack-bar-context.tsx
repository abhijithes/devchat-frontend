import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { BaseUserInfo } from "../../constant/types";
import SnackBar, { type SnackType } from "./SnackBar";

type ShowSnackBar = (
    message: string,
    type: SnackType,
    duration: number,
    user?: BaseUserInfo,
    navigationPath?: string,
    /** A second line, for a mention */
    detail?: string,
) => void;

const SnackBarContext = createContext<{ showSnackBar: ShowSnackBar } | undefined>(undefined);

interface SnackParams {
    message: string;
    type: SnackType;
    user?: BaseUserInfo;
    navigationPath?: string;
    detail?: string;
}

const SnackBarContextProvider = ({ children }: { children: ReactNode }) => {
    const [snackContent, setSnackContent] = useState<SnackParams | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    // Never changes, so effects can name it without running again.
    const showSnackBar = useCallback<ShowSnackBar>((message, type, duration, user, navigationPath, detail) => {
        setSnackContent({ message, type, user, navigationPath, detail });
        // Without this, the time of the last message would also end this one.
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setSnackContent(null), duration || 3000);
    }, []);

    const value = useMemo(() => ({ showSnackBar }), [showSnackBar]);
    return (
        <SnackBarContext.Provider value={value}>
            {snackContent && <SnackBar {...snackContent} />}
            {children}
        </SnackBarContext.Provider>
    );
};

export default SnackBarContextProvider;

export const useSnackBar = () => {
    const context = useContext(SnackBarContext);
    if (!context) throw new Error("useSnackBar must be used within a SnackBarContextProvider");
    return context;
};
