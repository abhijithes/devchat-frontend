import { useNotificationPermission, type NotificationState } from "../../utils/useNotificationPermission";
import { useSnackBar } from "../snack-bar/snack-bar-context";

const EXPLAINED: Record<NotificationState, string> = {
    on: "On for this device. Calls and messages reach you here when DevChat is closed.",
    off: "Off for this device. Turn them on to get calls and messages when DevChat is closed.",
    blocked: "Blocked for this device. To get calls and messages when DevChat is closed, allow notifications for DevChat in the settings of your browser or phone.",
    "needs-home-screen":
        "To get calls and messages when DevChat is closed, add it to your Home Screen: press Share in Safari, then Add to Home Screen. Open it from there and come back to this page.",
    unsupported: "This browser has no notifications, so calls and messages only reach you here while DevChat is open.",
};

/** The part of the settings about notifications on this device. */
const NotificationSetting = () => {
    const { state, turnOn } = useNotificationPermission();
    const { showSnackBar } = useSnackBar();

    const handleTurnOn = async () => {
        if (!(await turnOn())) showSnackBar("Notifications couldn't be turned on. Please try again later.", "error", 4000);
    };

    return (
        <section>
            <h2 className="text-xl font-medium mb-3">Notifications</h2>
            <p className="text-gray-600 md:w-1/2">{EXPLAINED[state]}</p>
            {state === "off" && (
                <button
                    onClick={handleTurnOn}
                    className="mt-3 text-sm font-medium border border-gray-300 px-5 py-2 rounded-md hover:bg-gray-100 transition"
                >
                    Turn on notifications
                </button>
            )}
        </section>
    );
};

export default NotificationSetting;
