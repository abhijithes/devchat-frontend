import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clipboard } from "lucide-react";
import { useLoader } from "../../contexts/GlobalLoaderContext";
import { deleteTask } from "../../services/task-service";
import type { Task } from "../../types/task";
import CheckUserRole from "../check-user-role/CheckUserRole";
import DeleteConfirmation from "../Conformation/DeleteConformation";
import DvcSideBar from "../dvc-side-bar/DvcSideBar";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import { AddTask } from "./AddTask";
import DetailedTaskView from "./DetailedTaskView";
import { EditTask } from "./EditTask";
import Pagination from "./Pagination";
import ProjectTeam from "./ProjectTeam";
import { TaskCards, TaskRows } from "./TaskRows";
import { useTasks } from "./useTasks";

const TASKS_PER_PAGE = 10;

type Dialog = { type: "add" } | { type: "edit" | "delete"; task: Task };

const TaskTable = ({ projectId }: { projectId: string }) => {
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();
    const { showLoader, hideLoader } = useLoader();

    const [currentPage, setCurrentPage] = useState(1);
    const [sort, setSort] = useState("latest");
    const [searchText, setSearchText] = useState("");
    // What is searched for: the text, once the typing stops
    const [search, setSearch] = useState("");
    const [dialog, setDialog] = useState<Dialog | null>(null);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [openedTask, setOpenedTask] = useState("");

    useEffect(() => {
        const timer = setTimeout(() => setSearch(searchText), 500);
        return () => clearTimeout(timer);
    }, [searchText]);

    const { page, isLoading, isError, setField } = useTasks(projectId, {
        page: currentPage,
        limit: TASKS_PER_PAGE,
        search,
        sort,
    });

    useEffect(() => {
        if (isLoading) showLoader();
        else hideLoader();
    }, [isLoading, showLoader, hideLoader]);

    const closeDialog = () => setDialog(null);

    const { mutate: removeTask, isPending: isDeleting } = useMutation({
        mutationFn: (taskId: string) => deleteTask(projectId, taskId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
            closeDialog();
            showSnackBar("Deleted Task Successfully", "success", 3000);
        },
        onError: (error) => {
            console.error("task deletion failed", error);
            showSnackBar("Deleted Task Failed", "error", 3000);
        },
    });

    if (isLoading) {
        return (
            <div className="centered">
                <p>Loading your tickets</p>
            </div>
        );
    }
    if (isError || !page) return <p>Failed to load tasks</p>;

    const { project, data: tasks, members, userRole } = page;
    const totalPages = page.totalPages || 1;

    const listProps = {
        tasks,
        userRole,
        onView: (task: Task) => {
            setOpenedTask(task._id);
            setIsDetailsOpen(true);
        },
        onEdit: (task: Task) => setDialog({ type: "edit", task }),
        onDelete: (task: Task) => setDialog({ type: "delete", task }),
        onFieldChange: setField,
    };

    return (
        <div className="!w-full rounded-2xl space-y-6 lg:space-y-8  ">
            <DvcSideBar active={isDetailsOpen} onClose={() => setIsDetailsOpen(false)}>
                <DetailedTaskView id={openedTask} />
            </DvcSideBar>

            {/* Project Info */}
            <section className="w-full space-y-3 lg:space-y-4">
                <h1 className="text-2xl lg:text-3xl font-semibold text-gray-900">{project.name}</h1>
                <div className="flex flex-col sm:flex-row sm:items-center sm:gap-4 text-sm text-gray-600">
                    <span>@ {new Date(project.createdAt || "").toLocaleString()}</span>
                    <span className="hidden sm:inline">•</span>
                    <span>
                        By <span className="font-medium text-gray-900">{project.createdBy?.email}</span>
                    </span>
                </div>
            </section>

            {/* Header & Controls */}
            <section className="flex flex-col gap-4 lg:gap-6">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="space-y-2">
                        <h1 className="text-xl lg:text-2xl font-bold text-gray-900">Project Tasks</h1>
                        <p className="text-gray-500 font-medium">
                            {tasks.length === 0 ? "No Tasks Available" : "All tasks for this project"}
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <p className="text-sm font-semibold text-gray-700">
                            Total Tasks:{" "}
                            <span className="font-bold text-[var(--color-accent)]">{page.totalTasks || 0}</span>
                        </p>
                        <CheckUserRole userRole={userRole}>
                            <button onClick={() => setDialog({ type: "add" })} className=" input-grad-btn text-sm ">
                                New Task
                            </button>
                        </CheckUserRole>
                    </div>
                </div>

                {/* Search and Filter */}
                <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                        <input
                            type="text"
                            placeholder="Search tasks..."
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20 focus:border-[var(--color-accent)] transition-colors"
                        />
                    </div>
                    <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                        aria-label="Sort"
                        className="border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20 focus:border-[var(--color-accent)] transition-colors"
                    >
                        <option value="latest">Latest</option>
                        <option value="oldest">Oldest</option>
                        <option value="my-task">My Tasks</option>
                    </select>
                </div>
            </section>

            {tasks.length > 0 ? (
                <>
                    <section className=" mt-6">
                        <TaskRows {...listProps} />
                        <TaskCards {...listProps} />
                    </section>
                    <Pagination current={currentPage} total={totalPages} onChange={setCurrentPage} />
                </>
            ) : (
                <div className="w-full py-16 lg:py-24 flex flex-col gap-4 items-center justify-center text-center bg-gray-50/50 rounded-2xl">
                    <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center">
                        <Clipboard className="w-8 h-8 text-gray-400" />
                    </div>
                    <div className="space-y-2">
                        <p className="text-gray-900 font-semibold">No tasks found!</p>
                        <p className="text-gray-600">Assign the first task for this project</p>
                    </div>
                    <CheckUserRole userRole={userRole}>
                        <button
                            onClick={() => setDialog({ type: "add" })}
                            className="px-6 py-2.5 rounded-lg text-sm font-medium bg-[var(--color-button)] text-white hover:bg-[var(--color-button)]/90 transition-colors "
                        >
                            New Task
                        </button>
                    </CheckUserRole>
                </div>
            )}

            {members.length > 0 && <ProjectTeam members={members} />}

            {/* Dialogs */}
            {dialog?.type === "add" && <AddTask onClose={closeDialog} member={members} projectId={projectId} />}
            {dialog?.type === "edit" && (
                <EditTask onClose={closeDialog} member={members} projectId={projectId} initialData={dialog.task} />
            )}
            {dialog?.type === "delete" && (
                <DeleteConfirmation
                    message={`Are you sure to delete "${dialog.task.name}?"`}
                    onConfirm={() => removeTask(dialog.task._id)}
                    onCancel={closeDialog}
                    isDeleting={isDeleting}
                />
            )}
        </div>
    );
};

export default TaskTable;
