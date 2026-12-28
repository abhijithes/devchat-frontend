import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useLoader } from "../../contexts/GlobalLoaderContext";
import { getTaskPreview } from "../../services/project-service";
import type { UserRole } from "../../types/project";
import { errorMessage } from "../../utils/error-message";

/** The first few tasks of a project. */
export const TicketList = ({ projectId, userRole }: { projectId: string; userRole?: UserRole }) => {
    const { showLoader, hideLoader } = useLoader();

    const {
        data: tasks = [],
        isLoading,
        error,
    } = useQuery({
        queryKey: ["previewTasks", projectId],
        queryFn: async () => {
            showLoader();
            try {
                return await getTaskPreview(projectId);
            } finally {
                hideLoader();
            }
        },
        staleTime: 5 * 60 * 1000, // 5 minutes
    });

    return (
        <div className="tasklist bg-primary w-full lg:w-2/5 p-5 flex flex-col justify-center gap-3 rounded-2xl">
            <div className="head flex flex-col sm:flex-row justify-between gap-2">
                <h5 className="text-lg font-medium">Tickets</h5>
                <div className="colorinfo flex gap-3 items-center flex-wrap">
                    <div className="flex items-center gap-1">
                        <span className="bg-red-500 w-5 h-5 inline-block rounded"></span>
                        <span className="text-xs">urgent</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <span className="bg-yellow-500 w-5 h-5 inline-block rounded"></span>
                        <span className="text-xs">required</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <span className="bg-green-500 w-5 h-5 inline-block rounded"></span>
                        <span className="text-xs">completed</span>
                    </div>
                </div>
            </div>
            <div className="tasks mt-4 h-[320px] max-h-[350px] flex flex-col overflow-auto">
                {isLoading ? (
                    <div className="flex justify-center items-center h-32">Loading tasks...</div>
                ) : error ? (
                    <div className="text-red-600">
                        Error: {errorMessage(error, "Failed to load tasks")}
                    </div>
                ) : tasks.length > 0 ? (
                    tasks.map((task) => (
                        <Link
                            to={`/project/${projectId}/viewtickets`}
                            key={task._id}
                            className={`task p-3 mb-3 border flex justify-between items-center hover:bg-white cursor-pointer ${
                                task.priority === "urgent"
                                    ? "border-red-500 "
                                    : task.priority === "required"
                                    ? "border-yellow-500 "
                                    : "border-green-500 "
                            }`}
                        >
                            <div
                                className={`w-5 h-5 mr-3 rounded border-2 ${
                                    task.priority === "urgent"
                                        ? "border-red-300 bg-red-500"
                                        : task.priority === "required"
                                        ? "border-yellow-300 bg-yellow-500"
                                        : "border-green-300 bg-green-500"
                                }`}
                            ></div>
                            <p className="font-semibold ">{task.taskId}</p>
                            <h6 className="flex-1 ml-3 text-xs">{task.name}</h6>
                            <ArrowRight size={16} />
                        </Link>
                    ))
                ) : (
                    <div className="text-sm opacity-70 self-center">No tasks found</div>
                )}
            </div>

            {(tasks.length > 0 || userRole !== "member") && (
                <Link to={`/project/${projectId}/viewtickets`} className="text-blue-500 text-center">
                    {tasks.length > 0 ? "All tasks" : "Add task"}
                </Link>
            )}
        </div>
    );
};
