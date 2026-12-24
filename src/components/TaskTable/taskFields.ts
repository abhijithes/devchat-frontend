import type { Task } from "../../types/task";

/** The color of the dot beside the priority. */
export const getPriorityColor = (priority?: Task["priority"]) => {
    switch (priority) {
        case "urgent":
            return "bg-red-500";
        case "required":
            return "bg-[var(--color-accent)]";
        case "completed":
            return "bg-green-500";
        default:
            return "bg-gray-400";
    }
};

export const formatDueDate = (dueDate: Task["dueDate"], month: "short" | "long" = "short") =>
    dueDate ? new Date(dueDate).toLocaleDateString("en-GB", { day: "numeric", month, year: "numeric" }) : "";
