import { Done, DoneAll } from "@mui/icons-material";
import type { Message } from "../../constant/messages";

const statusOf = ({ state, readby }: Message) => {
    if (state) return state === "failed" ? "not sent" : "sending";
    return readby?.length ? "seen" : "delivered";
};

/** When a message was sent, and for your own what became of it. It floats right, and the text wraps around it. */
const MessageTime = ({ message, isMine }: { message: Message; isMine: boolean }) => {
    const status = statusOf(message);
    const isSeen = status === "seen";

    return (
        <span className="float-right flex items-center gap-0.5 text-[10px] text-gray-500 select-none ml-2 mt-1">
            {isMine && (
                <>
                    <span
                        className={`${message.state ? "" : "opacity-0 md:opacity-100"} ${isSeen ? "text-green-500" : "text-gray-500"}`}
                    >
                        {status}
                    </span>
                    <span className="text-sm">
                        {message.state ? null : isSeen ? (
                            <DoneAll fontSize="inherit" className="text-green-500" />
                        ) : (
                            <Done fontSize="inherit" className="text-gray-400" />
                        )}
                    </span>
                </>
            )}
            <span className="ml-0.5">
                {message.isEdited && "Edited "}
                {new Date(message.createdAt).toLocaleString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                })}
            </span>
        </span>
    );
};

export default MessageTime;
