import { Phone, PhoneMissed } from "lucide-react";
import type { CallRecord } from "../../constant/messages";
import { formatDuration } from "./useCallStatus";

/** A finished call of a group, as a line in its chat. */
const GroupCallRecord = ({ call, isMine }: { call: CallRecord; isMine: boolean }) => {
    const starter = isMine ? "You" : ((typeof call.callerId === "object" && call.callerId?.firstName) || "Someone");
    const count = call.people?.length ?? 0;
    const wasMissed = call.status === "missed";
    const time = new Date(call.startedAt).toLocaleString([], { hour: "2-digit", minute: "2-digit" });

    return (
        <div className="w-full flex justify-center my-2">
            <div className="flex items-center gap-2.5 max-w-full px-4 py-2 rounded-2xl border border-zinc-200 bg-zinc-50">
                <span className={`size-8 shrink-0 centered rounded-full ${wasMissed ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
                    {wasMissed ? <PhoneMissed size={15} /> : <Phone size={15} />}
                </span>
                <p className="min-w-0 text-sm text-zinc-900">
                    <span className="block truncate">{starter} started a group call</span>
                    <span className="block text-xs text-zinc-500 truncate">
                        {time} · {wasMissed ? "Nobody joined" : `${count} people · ${formatDuration(call.durationSec ?? 0)}`}
                    </span>
                </p>
            </div>
        </div>
    );
};

export default GroupCallRecord;
