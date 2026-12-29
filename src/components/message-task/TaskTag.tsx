import { SquareCheck } from "lucide-react";
import type { MessageTask } from "../../constant/messages";

interface TaskTagProps {
    task: MessageTask;
    align: "left" | "right";
    onOpen: (taskId: string) => void;
}

const LOOK = "min-h-8 pl-2.5 pr-3 inline-flex items-center gap-1.5 rounded-full text-[13px] font-medium";

/** Under a message that was made into a task. Only people in the task's project can press it. */
const TaskTag = ({ task: { id }, align, onOpen }: TaskTagProps) => (
    <div className={`mt-1 ${align === "right" ? "text-right" : ""}`}>
        {id ? (
            <button
                type="button"
                onClick={() => onOpen(id)}
                className={`${LOOK} bg-violet-100 text-violet-700 hover:bg-violet-200 transition-colors cursor-pointer`}
            >
                <SquareCheck size={16} />
                Task created
            </button>
        ) : (
            <span className={`${LOOK} bg-zinc-200 text-zinc-600`}>
                <SquareCheck size={16} />
                Task created
            </span>
        )}
    </div>
);

export default TaskTag;
