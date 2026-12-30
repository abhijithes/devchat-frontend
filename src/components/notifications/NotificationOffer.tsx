import { BellRing, X } from "lucide-react";
import { useNotificationPermission } from "../../utils/useNotificationPermission";
import { useSnackBar } from "../snack-bar/snack-bar-context";

/** Above the chat list, until this device gets notifications or the person says no. */
const NotificationOffer = ({ className = "" }: { className?: string }) => {
    const { shouldOffer, turnOn, dismiss } = useNotificationPermission();
    const { showSnackBar } = useSnackBar();
    if (!shouldOffer) return null;

    const handleTurnOn = async () => {
        if (!(await turnOn())) showSnackBar("Notifications couldn't be turned on. Please try again later.", "error", 4000);
    };

    return (
        <section aria-label="Notifications" className={`flex items-center gap-3 rounded-xl bg-zinc-100 p-3 ${className}`}>
            <BellRing size={20} aria-hidden="true" className="shrink-0 text-zinc-600" />
            <p className="flex-1 min-w-0 text-sm text-zinc-700">Get calls and messages when DevChat is closed.</p>
            <button
                type="button"
                onClick={handleTurnOn}
                className="shrink-0 rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 transition-colors cursor-pointer"
            >
                Turn on
            </button>
            <button
                type="button"
                onClick={dismiss}
                aria-label="Not now"
                title="Not now"
                className="shrink-0 rounded-lg p-1 text-zinc-500 hover:bg-zinc-200 transition-colors cursor-pointer"
            >
                <X size={18} />
            </button>
        </section>
    );
};

export default NotificationOffer;
