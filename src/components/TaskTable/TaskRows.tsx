import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { UserRole } from "../../types/project";
import type { Task } from "../../types/task";
import CheckUserRole from "../check-user-role/CheckUserRole";
import UserIcon from "../userIcon/usericon";
import { PrioritySelect, StatusSelect } from "./TaskFieldSelects";
import { formatDueDate, getPriorityColor } from "./taskFields";
import type { TaskFieldChange } from "./useTasks";

interface TaskListProps {
    tasks: Task[];
    userRole: UserRole;
    onView: (task: Task) => void;
    onEdit: (task: Task) => void;
    onDelete: (task: Task) => void;
    onFieldChange: (change: TaskFieldChange) => void;
}

const PriorityDot = ({ priority }: { priority: string }) => (
    <span className={`${getPriorityColor(priority)} w-2 h-2 rounded-full`}></span>
);

/** The tasks on a wide screen. */
export const TaskRows = ({ tasks, userRole, onView, onEdit, onDelete, onFieldChange }: TaskListProps) => {
    const headings = ["ID", "Task name", "Priority", "Status", "Assignee", "Due Date"];
    if (userRole !== "member") headings.push("Edit", "Delete");
    headings.push("View");

    const selectStyle =
        "bg-transparent border-0 p-0 text-sm font-medium focus:ring-0 focus:outline-none cursor-pointer";

    return (
        <div className="hidden lg:block  rounded-xl border border-gray-200 ">
            <table className="w-full  border-collapse">
                <thead className="bg-gray-50/80 backdrop-blur-sm">
                    <tr>
                        {headings.map((heading) => (
                            <th key={heading} className="py-4 px-6 font-semibold text-left text-gray-900 text-sm">
                                {heading}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                    {tasks.map((task) => (
                        <tr
                            key={task._id}
                            className="hover:bg-gray-50/80 transition-colors group"
                            title={
                                task.assigner
                                    ? `Assigned By ${task.assigner.firstName} ${task.assigner.lastName}`
                                    : undefined
                            }
                        >
                            <td className="py-4 px-6 font-medium text-gray-900">{task.taskId}</td>
                            <td className="py-4 px-6 max-w-[200px]">
                                <span className="truncate block" title={task.name}>
                                    {task.name}
                                </span>
                            </td>
                            <td className="py-4 px-6">
                                <div className="flex items-center gap-3">
                                    <PriorityDot priority={task.priority} />
                                    <PrioritySelect
                                        value={task.priority}
                                        onChange={(e) =>
                                            onFieldChange({ id: task._id, field: "priority", value: e.target.value })
                                        }
                                        className={selectStyle}
                                    />
                                </div>
                            </td>
                            <td className="py-4 px-6">
                                <StatusSelect
                                    value={task.status}
                                    onChange={(e) =>
                                        onFieldChange({ id: task._id, field: "status", value: e.target.value })
                                    }
                                    className={selectStyle}
                                />
                            </td>
                            <td className="py-4 px-6 text-gray-600 flex items-center gap-2">
                                {task.assignee && <UserIcon user={task.assignee} />}
                                {task.assignee?.firstName ?? "Nobody"}
                            </td>
                            <td className="py-4 px-6 text-gray-600">{formatDueDate(task.dueDate)}</td>

                            <CheckUserRole userRole={userRole}>
                                <td className="py-4 px-6">
                                    <button
                                        onClick={() => onEdit(task)}
                                        className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                                        title="Edit"
                                    >
                                        <Pencil size={16} />
                                    </button>
                                </td>
                                <td className="py-4 px-6">
                                    <button
                                        onClick={() => onDelete(task)}
                                        className="p-2 rounded-lg text-red-600 hover:text-red-900 hover:bg-red-50 transition-colors"
                                        title="Delete"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </td>
                            </CheckUserRole>

                            <td className="py-4 px-6">
                                <button
                                    onClick={() => onView(task)}
                                    className="text-gray-400 hover:text-gray-700 transition-colors p-1 rounded hover:bg-gray-100"
                                    title="View details"
                                >
                                    <MoreHorizontal size={20} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

/** The same tasks on a phone or tablet. */
export const TaskCards = ({ tasks, userRole, onView, onEdit, onDelete, onFieldChange }: TaskListProps) => (
    <div className="lg:hidden space-y-3">
        {tasks.map((task) => (
            <div key={task._id} className="bg-white border border-gray-200 rounded-xl p-4  space-y-3">
                <div className="flex justify-between items-start">
                    <div className="space-y-1">
                        <h3 className="font-semibold text-gray-900">{task.taskId}</h3>
                        <p className="text-gray-700 text-sm">{task.name}</p>
                    </div>
                    <button
                        onClick={() => onView(task)}
                        aria-label="View details"
                        className="text-gray-400 hover:text-gray-700 transition-colors"
                    >
                        <MoreHorizontal size={20} />
                    </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                        <span className="text-gray-500 text-xs">Priority</span>
                        <div className="flex items-center gap-2 mt-1">
                            <PriorityDot priority={task.priority} />
                            <PrioritySelect
                                value={task.priority}
                                onChange={(e) =>
                                    onFieldChange({ id: task._id, field: "priority", value: e.target.value })
                                }
                                className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
                            />
                        </div>
                    </div>

                    <div>
                        <span className="text-gray-500 text-xs">Status</span>
                        <StatusSelect
                            value={task.status}
                            onChange={(e) => onFieldChange({ id: task._id, field: "status", value: e.target.value })}
                            className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm mt-1"
                        />
                    </div>
                </div>

                <div className="text-sm space-y-1">
                    <p className="text-gray-600">
                        <span className="text-gray-500">Assigned to: </span>
                        {task.assignee?.email}
                    </p>
                    <p className="text-gray-600">
                        <span className="text-gray-500">Due: </span>
                        {formatDueDate(task.dueDate)}
                    </p>
                </div>

                <CheckUserRole userRole={userRole}>
                    <div className="flex gap-2 pt-2">
                        <button
                            onClick={() => onEdit(task)}
                            className="flex-1 py-2 px-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors text-sm font-medium"
                        >
                            Edit
                        </button>
                        <button
                            onClick={() => onDelete(task)}
                            className="flex-1 py-2 px-3 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 transition-colors text-sm font-medium"
                        >
                            Delete
                        </button>
                    </div>
                </CheckUserRole>
            </div>
        ))}
    </div>
);
