import { Info } from "lucide-react";
import "./snackbar.css";
import MentionBadge from "../chats/MentionBadge";
import Avatar from "../userIcon/Avatar";
import { Link } from "react-router-dom";
import type { BaseUserInfo } from "../../constant/types";
import { appPath } from "../../utils/appPath";

export type SnackType = "success" | "error" | "info" | "drop-notification" | "mention";

interface Props {
  message: string;
  type: SnackType;
  user?: BaseUserInfo;
  navigationPath?: string;
  detail?: string;
}

/** Someone named you in a chat. The whole box leads to the message. */
const MentionNotice = ({ message, user, navigationPath, detail }: Props) => (
  <div
    role="status"
    className="fixed top-10 left-1/2 -translate-x-1/2 z-[9999] w-[90%] max-w-100 flex items-center gap-3.5 px-3.5 py-3 rounded-xl bg-white/90 backdrop-blur-xl text-black border border-zinc-300 shadow-2xl snack-show"
  >
    <span className="relative shrink-0">
      <Avatar name={user?.firstName} picture={user?.profilePicture} style="size-10" />
      <MentionBadge className="absolute -right-1.5 -bottom-1.5 size-5.5 text-[11px] border-2 border-white" />
    </span>
    <span className="flex-1 min-w-0">
      <Link to={appPath(navigationPath ?? "/")} className="block truncate text-[15px] font-medium before:absolute before:inset-0">
        {message}
      </Link>
      <span className="block truncate text-sm text-zinc-600">{detail}</span>
    </span>
  </div>
);

const SnackBar = (props: Props) => {
  const { message, type, user, navigationPath } = props;
  if (type === "mention") return <MentionNotice {...props} />;

  const baseClasses =
    "w-[90%] md:w-max fixed text-base flex  items-center justify-start gap-2 px-4 py-2 rounded  border border-zinc-300 shadow-2xl z-[9999] snack-show transition-all duration-300";

  const typeClasses =
    type === "success"
      ? "bg-green-500 text-white"
      : type === "error"
      ? "bg-red-500 text-white"
      : type === "info"
      ? "bg-white text-black"
      : type === "drop-notification"
      ? "flex-col text-black bg-transparent backdrop-blur-xl rounded-md"
      : "";

  const positionClasses = "top-10 left-1/2 -translate-x-1/2";

  return (
    <div role="status" className={`${baseClasses} ${typeClasses} ${positionClasses}`}>
      {user && (
        <div className="w-full flex gap-2  items-center justify-start">
          <Avatar name={user.firstName} picture={user.profilePicture} style="w-8 h-8" />
          <p>{user.email}</p>
        </div>
      )}
      {type !== "drop-notification" && <Info />}{" "}
      {navigationPath ? (
        // The whole box can be clicked.
        <Link to={appPath(navigationPath)} className="before:absolute before:inset-0">
          {message}
        </Link>
      ) : (
        message
      )}
    </div>
  );
};

export default SnackBar;
