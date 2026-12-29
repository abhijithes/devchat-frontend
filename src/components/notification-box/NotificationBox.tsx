import { Check, CheckCheck, Dot, X } from "lucide-react";
import { useSocket } from "../../contexts/SocketBaseContext";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import "./styles.css";
import Spinner from "../loaders/Spinner";
import MentionBadge from "../chats/MentionBadge";
import UserIcon from "../userIcon/usericon";
import { Delete } from "@mui/icons-material";
import DeleteConfirmation from "../Conformation/DeleteConformation";
import { deleteNotification, deleteNotifications, markNotificationRead } from "../../services/notification-service";
import { Link } from "react-router-dom";
import DvcCheckBox from "../buttons/CheckBox";
import { appPath } from "../../utils/appPath";

interface NotificationBoxProps {
    style?: string;
    ref?: React.Ref<HTMLDivElement>;
    opened?: boolean;
    closeNotificationBox: () => void;
}

const FILTERS = ["All", "Unread", "select"] as const;

const UNITS = [
    { name: "years", seconds: 31536000 },
    { name: "months", seconds: 2592000 },
    { name: "days", seconds: 86400 },
    { name: "hours", seconds: 3600 },
    { name: "minutes", seconds: 60 },
];

const timeAgo = (date: string) => {
    const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
    const unit = UNITS.find((unit) => Math.floor(seconds / unit.seconds) > 1);
    return unit ? `${Math.floor(seconds / unit.seconds)} ${unit.name} ago` : "just now";
};

const NotificationBox = ({ style, ref, opened, closeNotificationBox }: NotificationBoxProps) => {
    const { notifications, isLoading } = useSocket();
    const { showSnackBar } = useSnackBar();
    const queryClient = useQueryClient();

    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
    const [openConformation, setOpenConformation] = useState(false);
    const [selectedNotifications, setSelectedNotification] = useState<string[]>([]);

    /** Saves a change to the notifications and answers whether it worked. */
    const change = async (request: Promise<void>, done: string, failed: string) => {
        setLoading(true);
        try {
            await request;
        } catch (error) {
            console.error(failed, error);
            showSnackBar(failed, "error", 2500);
            return false;
        } finally {
            setLoading(false);
        }
        showSnackBar(done, "success", 2500);
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
        return true;
    };

    const handleReadedNotification = (id: string) =>
        change(markNotificationRead(id), "Notification marked as read", "Error occured");

    const handleDeleteNotification = (id: string) =>
        change(deleteNotification(id), "Notification deleted", "Delete operation failed");

    const handleFilter = (next: (typeof FILTERS)[number]) => {
        setFilter(next);
        setSelectedNotification([]);
    };

    const handleSelect = (id: string, selected: boolean) =>
        setSelectedNotification((prev) => (selected ? [...prev, id] : prev.filter((other) => other !== id)));

    const handleBulkDelete = async () => {
        const deleted = await change(
            deleteNotifications(selectedNotifications),
            "Deleted selected notifications",
            "Delete operation failed",
        );
        setOpenConformation(false);
        if (deleted) setSelectedNotification([]);
    };

    const shown = filter === "Unread" ? notifications.filter((notification) => !notification.read) : notifications;
    const areAllSelected = notifications.length > 0 && selectedNotifications.length === notifications.length;

    return (
        <div
            ref={ref}
            // Out of sight, it is out of reach of the keyboard and screen readers too.
            inert={!opened}
            className={`w-full md:w-96  h-screen md:h-[95vh] bg-linear-to-b from-zinc-100 to-white  shadow-xl border border-zinc-300 md:rounded-3xl    fixed top-0 ${
                opened ? "right-0 md:-right-3" : "-right-full"
            }  z-99999  overflow-hidden transition-all duration-300 delay-200  ${style}   `}
        >
            {openConformation && (
                <DeleteConfirmation
                    message="Do you want to delete bulk notification ?"
                    onCancel={() => setOpenConformation(false)}
                    onConfirm={handleBulkDelete}
                />
            )}
            <div className="w-full h-max bg-white sticky top-0 p-5 flex items-center justify-between border-b border-zinc-200 ">
                <h1 className="font-semibold text-start  ">Notifications</h1>

                <button type="button" aria-label="Close" onClick={closeNotificationBox} className="cursor-pointer">
                    <X size={17} />
                </button>
            </div>
            {(loading || isLoading) && (
                <div className="w-full grid place-items-center p-2 mt-2">
                    <Spinner />
                </div>
            )}
            <div className="w-full  max-h-12   p-2 px-8 flex gap-2 items-end justify-end sticky top-0  overflow-x-auto">
                {FILTERS.map((name) => (
                    <button
                        type="button"
                        style={name === filter ? { color: "var(--color-white)", background: "var(--color-black)" } : {}}
                        key={name}
                        aria-pressed={name === filter}
                        onClick={() => handleFilter(name)}
                        className="px-4 p-1 text-sm border  border-zinc-300 rounded-full hover:bg-zinc-300 cursor-pointer"
                    >
                        {name}
                    </button>
                ))}

                {selectedNotifications.length ? (
                    <div className="flex">
                        <button
                            aria-label="Delete the selected notifications"
                            onClick={() => setOpenConformation(true)}
                            className="px-4 p-1 text-sm  rounded-full hover:bg-red-300 cursor-pointer transition-all"
                        >
                            <Delete fontSize="small" className="text-red-500" />
                        </button>
                    </div>
                ) : null}
                {filter === "select" && (
                    <div className="p-2">
                        <DvcCheckBox
                            label="Select all"
                            checked={areAllSelected}
                            onChange={(checked) =>
                                setSelectedNotification(checked ? notifications.map(({ _id }) => _id) : [])
                            }
                        />
                    </div>
                )}
            </div>
            <div className="h-[83%]  overflow-auto">
                {notifications.length === 0 ? (
                    <div className="p-4 text-gray-500">No new notifications</div>
                ) : (
                    <ul className="space-y-3.5  text-start px-5 mt-3 pb-5 ">
                        {shown.map((notification) => {
                            const { _id, read, senderId: sender, navigationPath, message, detail, timeStamp } = notification;
                            return (
                                <li
                                    key={_id}
                                    className={`bg-gradient-to-tr  p-4  rounded-xl   border border-zinc-100 hover:border-zinc-300 hover:bg-white   ${
                                        read ? "from-zinc-200 to-white " : " from-sky-100 to-white "
                                    }`}
                                >
                                    <div className="flex items-center justify-end">
                                        {filter === "select" && (
                                            <DvcCheckBox
                                                label="Select this notification"
                                                checked={selectedNotifications.includes(_id)}
                                                onChange={(checked) => handleSelect(_id, checked)}
                                            />
                                        )}
                                    </div>
                                    <div className="mb-2 flex gap-2 items-center">
                                        <span className="relative shrink-0">
                                            <UserIcon user={{ ...sender, firstName: sender.email }} style="w-8 h-8" />
                                            {notification.type === "mention" && (
                                                <MentionBadge className="absolute -right-1.5 -bottom-1 size-5 text-[11px] border-2 border-white pointer-events-none" />
                                            )}
                                        </span>
                                        <p className="text-xs">{sender.email}</p>
                                    </div>
                                    {navigationPath ? (
                                        <Link
                                            to={appPath(navigationPath)}
                                            // On a phone, the list covers the page it opens.
                                            onClick={closeNotificationBox}
                                            className="hover:border-b border-zinc-400"
                                        >
                                            {message}
                                        </Link>
                                    ) : (
                                        <p>{message}</p>
                                    )}
                                    {detail && <p className="mt-0.5 text-sm text-zinc-600 truncate">{detail}</p>}
                                    <div className="mt-4 flex items-center justify-between">
                                        <span className="text-xs text-gray-400">
                                            {new Date(timeStamp).toLocaleString()}
                                        </span>

                                        <div className="text-xs text-gray-400 flex items-center">
                                            {read ? (
                                                <span title="Read" className="p-1">
                                                    <CheckCheck size={17} className="text-green-500" />
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    title="Mark as Read"
                                                    className="cursor-pointer m-1 p-2 hover:bg-zinc-200 rounded-full transition-opacity active:scale-50"
                                                    onClick={() => handleReadedNotification(_id)}
                                                >
                                                    <Check size={17} className="text-blue-500" />
                                                </button>
                                            )}
                                            {read && (
                                                <button
                                                    type="button"
                                                    className="text-red-400 cursor-pointer"
                                                    onClick={() => handleDeleteNotification(_id)}
                                                >
                                                    delete
                                                </button>
                                            )}
                                            <Dot className="text-blue-500" size={27} /> {timeAgo(timeStamp)}
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
};

export default NotificationBox;
