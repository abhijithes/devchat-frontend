import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, FileText, X } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import type { Message } from "../../constant/messages";
import type { BaseUserInfo } from "../../constant/types";
import { createTask, getNewTaskForm } from "../../services/task-service";
import type { TaskInput } from "../../types/task";
import { dayFromNow, formatSentAt } from "../../utils/date";
import { errorMessage } from "../../utils/error-message";
import { getUserPublicInfo } from "../../utils/token";
import { changeMessages, withTask } from "../chat-window/messageCache";
import Overlay from "../group-details/Overlay";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import AssigneePicker from "./AssigneePicker";
import { fileName, isPicture, kindOf, nameFrom, toDocument } from "./messageToTask";
import { Option, Picker } from "./Picker";
import { useManagedProjects } from "./useManagedProjects";

interface CreateTaskDialogProps {
    message: Message;
    chatMembers: BaseUserInfo[];
    onClose: () => void;
}

const LABEL = "block mb-1.5 text-sm font-medium text-zinc-600";
const FIELD = "w-full min-h-12 px-3.5 py-2.5 rounded-lg bg-zinc-50 border border-zinc-300 outline-none focus:border-black";
const DAYS = [
    { label: "Today", day: 0 },
    { label: "Tomorrow", day: 1 },
    { label: "In a week", day: 7 },
];
const PRIORITIES = [
    { label: "Required", value: "required" },
    { label: "Urgent", value: "urgent" },
];

const Choice = ({ isChosen, onChoose, children }: { isChosen: boolean; onChoose: () => void; children: ReactNode }) => (
    <button
        type="button"
        aria-pressed={isChosen}
        onClick={onChoose}
        className={`min-h-11 px-4 rounded-full border text-[15px] transition-colors cursor-pointer ${
            isChosen ? "bg-black border-black text-white" : "border-zinc-300 hover:bg-zinc-100"
        }`}
    >
        {children}
    </button>
);

/** Makes a chat message into a task of a project. The message fills in what it can. */
const CreateTaskDialog = ({ message, chatMembers, onClose }: CreateTaskDialogProps) => {
    const id = useId();
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();
    const projects = useManagedProjects();

    const [openList, setOpenList] = useState<"project" | "assignee" | null>(projects.length > 1 ? "project" : null);
    const [chosenProjectId, setChosenProjectId] = useState("");
    const [assigneeId, setAssigneeId] = useState("");
    const [name, setName] = useState(() => nameFrom(message));
    const [description, setDescription] = useState(message.text ?? "");
    const [files, setFiles] = useState(message.files ?? []);
    const [dueDate, setDueDate] = useState(() => dayFromNow(0));
    const [isPickingDate, setIsPickingDate] = useState(false);
    const [priority, setPriority] = useState("required");
    // Until something is typed, the project's next ID is used.
    const [typedId, setTypedId] = useState<string | null>(null);
    const [showsMore, setShowsMore] = useState(false);

    const project = projects.length === 1 ? projects[0] : projects.find(({ _id }) => _id === chosenProjectId);
    const {
        data: form,
        isError,
        refetch,
    } = useQuery({
        queryKey: ["newTask", project?._id],
        queryFn: project ? () => getNewTaskForm(project._id) : skipToken,
        // Someone else may have used the ID meanwhile.
        gcTime: 0,
    });
    const assignee = form?.members.find(({ _id }) => _id === assigneeId);
    const taskId = typedId ?? form?.taskId ?? "";
    const isReady = !!project && !!assignee && !!name.trim() && !!taskId.trim();

    const { mutate: save, isPending } = useMutation({
        mutationFn: ({ projectId, task }: { projectId: string; projectName: string; task: TaskInput }) => createTask(projectId, task),
        onSuccess: (newId, { projectId, projectName, task }) => {
            changeMessages(queryClient, message.roomId, withTask(message._id, { id: newId }));
            queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
            queryClient.invalidateQueries({ queryKey: ["previewTasks", projectId] });
            showSnackBar(`${task.taskId} was created in ${projectName}`, "success", 3000);
            onClose();
        },
        onError: (error) => showSnackBar(errorMessage(error, "The task couldn't be created. Please try again."), "error", 3000),
    });

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (!project || !assignee || !isReady || isPending) return;
        save({
            projectId: project._id,
            projectName: project.name,
            task: {
                messageId: message._id,
                name: name.trim(),
                description: description.trim(),
                documents: files.map(toDocument),
                assignee: { _id: assignee._id, email: assignee.email },
                dueDate,
                priority,
                status: "not-started",
                taskId: taskId.trim(),
            },
        });
    };

    const isMine = message.senderId?._id === getUserPublicInfo()?.id;
    const writer = isMine ? "your" : message.senderId ? `${message.senderId.firstName}'s` : "a";
    const toggle = (list: "project" | "assignee") => setOpenList(openList === list ? null : list);

    return (
        <Overlay onClose={onClose} locked={isPending} className="md:items-center md:p-5">
            <form
                role="dialog"
                aria-modal="true"
                aria-labelledby={`${id}-title`}
                onSubmit={handleSubmit}
                className="w-full md:max-w-140 md:max-h-full flex flex-col bg-white md:rounded-2xl shadow-2xl transition-transform duration-200 ease-out starting:translate-y-full md:starting:translate-y-2 motion-reduce:transition-none"
            >
                <header className="shrink-0 flex items-center gap-2 pl-5.5 pr-3 pt-4 pb-3">
                    <div className="flex-1 min-w-0">
                        <h2 id={`${id}-title`} className="text-xl font-semibold">
                            Create task
                        </h2>
                        <p className="truncate text-sm text-zinc-500">
                            From {writer} {kindOf(message)}, {formatSentAt(message.createdAt)}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isPending}
                        aria-label="Close without saving"
                        className="size-11 shrink-0 centered rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                    >
                        <X size={22} />
                    </button>
                </header>

                <div className="flex-1 min-h-0 overflow-y-auto px-5.5 pt-2.5 pb-6 space-y-5.5">
                    <Picker
                        label="Project"
                        placeholder="Choose a project"
                        value={project && <span className="truncate">{project.name}</span>}
                        isOpen={openList === "project"}
                        onToggle={() => toggle("project")}
                        disabled={projects.length < 2}
                    >
                        {projects.map(({ _id, name, role }) => (
                            <Option
                                key={_id}
                                title={name}
                                note={role === "owner" ? "You own it" : "You manage it"}
                                isChosen={_id === project?._id}
                                onChoose={() => {
                                    if (_id !== project?._id) setTypedId(null);
                                    setChosenProjectId(_id);
                                    setOpenList(null);
                                }}
                            />
                        ))}
                    </Picker>

                    <div>
                        <label htmlFor={`${id}-name`} className={LABEL}>
                            Task name
                        </label>
                        <input
                            id={`${id}-name`}
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            maxLength={300}
                            autoComplete="off"
                            placeholder="What needs doing?"
                            className={FIELD}
                        />
                    </div>

                    <div>
                        <label htmlFor={`${id}-details`} className={LABEL}>
                            Details
                        </label>
                        <textarea
                            id={`${id}-details`}
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            maxLength={50_000}
                            rows={message.text ? 4 : 2}
                            placeholder="Anything to add?"
                            className={`${FIELD} block resize-none`}
                        />
                        {files.map((file) => (
                            <div key={file.url} className="mt-2.5 p-2 flex items-center gap-3 rounded-xl border border-zinc-200">
                                {isPicture(file) ? (
                                    <img src={file.url} alt="" className="w-16 h-12 shrink-0 object-cover rounded-md" />
                                ) : (
                                    <span className="size-12 shrink-0 centered rounded-md bg-zinc-100 text-zinc-600">
                                        <FileText size={20} />
                                    </span>
                                )}
                                <span className="flex-1 min-w-0">
                                    <span className="block truncate text-[15px] font-medium">{fileName(file)}</span>
                                    <span className="block text-[13px] text-zinc-500">Goes with the task</span>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setFiles(files.filter(({ url }) => url !== file.url))}
                                    aria-label={`Leave out ${fileName(file)}`}
                                    className="size-11 shrink-0 centered rounded-xl text-zinc-600 hover:bg-zinc-200 hover:text-black transition-colors cursor-pointer"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        ))}
                        <p className="mt-2 flex gap-2 text-sm text-zinc-600">
                            <Eye size={18} aria-hidden="true" className="shrink-0 mt-px text-violet-700" />
                            Everyone in {project?.name ?? "the project"} can read this, including people who aren't in this chat.
                        </p>
                    </div>

                    <AssigneePicker
                        projectName={project?.name}
                        members={form?.members}
                        chatMembers={chatMembers}
                        assignee={assignee}
                        isOpen={openList === "assignee"}
                        onToggle={() => toggle("assignee")}
                        onChoose={(personId) => {
                            setAssigneeId(personId);
                            setOpenList(null);
                        }}
                    />
                    {isError && (
                        <p role="alert" className="-mt-3 text-sm text-red-600">
                            The people in this project couldn't be loaded.
                            <button type="button" onClick={() => refetch()} className="ml-2 font-semibold underline cursor-pointer">
                                Try again
                            </button>
                        </p>
                    )}

                    <div role="group" aria-label="Due">
                        <span className={LABEL}>Due</span>
                        <div className="flex flex-wrap gap-2">
                            {DAYS.map(({ label, day }) => (
                                <Choice
                                    key={label}
                                    isChosen={!isPickingDate && dueDate === dayFromNow(day)}
                                    onChoose={() => {
                                        setIsPickingDate(false);
                                        setDueDate(dayFromNow(day));
                                    }}
                                >
                                    {label}
                                </Choice>
                            ))}
                            <Choice isChosen={isPickingDate} onChoose={() => setIsPickingDate(true)}>
                                Pick a date
                            </Choice>
                        </div>
                        {isPickingDate && (
                            <input
                                type="date"
                                aria-label="Due date"
                                value={dueDate}
                                onChange={(event) => setDueDate(event.target.value)}
                                className={`${FIELD} mt-2.5`}
                            />
                        )}
                    </div>

                    {/* The ID has to be typed when the project's latest one has no number to count on from. */}
                    {showsMore || form?.taskId === "" ? (
                        <>
                            <div role="group" aria-label="Priority">
                                <span className={LABEL}>Priority</span>
                                <div className="flex gap-2">
                                    {PRIORITIES.map(({ label, value }) => (
                                        <Choice key={value} isChosen={priority === value} onChoose={() => setPriority(value)}>
                                            {label}
                                        </Choice>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label htmlFor={`${id}-task-id`} className={LABEL}>
                                    Task ID
                                </label>
                                <input
                                    id={`${id}-task-id`}
                                    value={taskId}
                                    onChange={(event) => setTypedId(event.target.value)}
                                    maxLength={100}
                                    autoComplete="off"
                                    className={FIELD}
                                />
                            </div>
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setShowsMore(true)}
                            className="w-full pt-4 flex items-center gap-2.5 border-t border-zinc-200 text-left text-[15px] cursor-pointer"
                        >
                            <span className="flex-1">
                                Priority and task ID
                                <span className="block text-sm text-zinc-500">
                                    {PRIORITIES.find(({ value }) => value === priority)?.label}
                                    {taskId && `, ${taskId}`}
                                </span>
                            </span>
                            <span className="font-medium text-violet-700">Change</span>
                        </button>
                    )}
                </div>

                <footer className="shrink-0 flex gap-2.5 px-5.5 pt-3.5 pb-5 border-t border-zinc-200 md:justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isPending}
                        className="flex-1 md:flex-none md:!w-28 !py-3 input-grad-btn-invert disabled:opacity-40"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={!isReady || isPending}
                        className="flex-1 md:flex-none md:min-w-36 !py-3 input-grad-btn disabled:opacity-40"
                    >
                        {isPending ? "Creating..." : "Create task"}
                    </button>
                </footer>
            </form>
        </Overlay>
    );
};

export default CreateTaskDialog;
