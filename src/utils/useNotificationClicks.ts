import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { appPath } from "./appPath";

/** Opens the page of a notification that was pressed while DevChat is open. It comes from `public/sw.js`. */
export const useNotificationClicks = () => {
    const navigate = useNavigate();

    useEffect(() => {
        const worker = navigator.serviceWorker;
        const onMessage = ({ data }: MessageEvent<{ type?: string; url?: string } | null>) => {
            if (data?.type === "open" && data.url) navigate(appPath(data.url));
        };
        worker?.addEventListener("message", onMessage);
        return () => worker?.removeEventListener("message", onMessage);
    }, [navigate]);
};
