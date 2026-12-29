import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import UserIcon from "../userIcon/usericon";
import { formatDueDate, getPriorityColor } from "./taskFields";
import { Pencil, X } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import {
    addComment,
    deleteComment,
    editComment,
    getTaskDetails,
    setTaskDescription,
    setTaskProgress,
} from "../../services/task-service";
import type { TaskComment } from "../../types/task";
import TaskSourceCard from "../message-task/TaskSourceCard";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import { Delete, EditDocument } from "@mui/icons-material";
import Spinner from "../loaders/Spinner";
import { datePipe } from "../../utils/date";
import { errorMessage } from "../../utils/error-message";
import { getUserPublicInfo } from "../../utils/token";
import TicketDetailsSkeleton from "./TicketSkeleton";
import ProgressBar from "../ui/ProgessBar";
import UploadButton from "../buttons/uploudbtn";
import ProjectDocuments from "../projectDocuments/projectDocuments";
interface DetailedTaskViewProps {
    id: string;
}

export const DetailedTaskView: React.FC<DetailedTaskViewProps> = ({ id }) => {
    const [isCommentShow, setIsCommentShown] = useState(false);
    const [loading, setLoading] = useState(false);
    const [selectedComment, setSelectedComment] = useState<TaskComment | null>(null);
    const [progress, setProgress] = useState(0);
    const sectionRef = useRef<HTMLDivElement>(null);
    const [description, setDescription] = useState("");
    const descriptionRef = useRef<HTMLTextAreaElement>(null);
    const [focusDescription, setFocusDescription] = useState(false);

    const { showSnackBar } = useSnackBar();
    const queryClient = useQueryClient();
    const user = getUserPublicInfo();

    const { data: ticket, isLoading, isError } = useQuery({
        queryKey: ["taskDetails", id],
        queryFn: () => getTaskDetails(id),
        enabled: !!id,
    });

    useEffect(() => {
        if (ticket) {
            setProgress(ticket.progressPercentage || 0);
            setDescription(ticket.taskDescription);
        } else {
            setProgress(0);
        }
    }, [ticket]);

    useEffect(() => {
        if (isCommentShow && sectionRef.current) {
            sectionRef.current.scrollIntoView({
                behavior: "smooth",
                block: "center",
            });
        }
    }, [isCommentShow]);

    /** Saves a change to the comments and answers whether it worked. */
    const change = async (request: Promise<void>, done: string, failed: string) => {
        setLoading(true);
        try {
            await request;
        } catch (error) {
            showSnackBar(errorMessage(error, failed), "error", 2000);
            return false;
        } finally {
            setLoading(false);
        }
        showSnackBar(done, "success", 2000);
        queryClient.invalidateQueries({ queryKey: ["taskDetails", id] });
        return true;
    };

    const closeCommentForm = () => {
        setSelectedComment(null);
        setIsCommentShown(false);
    };

    const handleAddComment = async (comment: string) => {
        const saved = await change(addComment(id, comment), "New comment added successfully", "Failed to add comment");
        if (saved) closeCommentForm();
        return saved;
    };

    const handleEdit = async (commentId: string, comment: string) => {
        const saved = await change(
            editComment(id, commentId, comment),
            "Comment updated successfully",
            "Failed to update comment",
        );
        if (saved) closeCommentForm();
        return saved;
    };

    const handleDelete = (commentId: string) =>
        change(deleteComment(id, commentId), "Comment deleted successfully", "Failed to delete comment");

    const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = Math.max(0, Math.min(100, Number(e.target.value)));
        setProgress(value);
    };
    const handleAddDocument = () => {
        queryClient.invalidateQueries({ queryKey: ["taskDetails", id] });
    };
    const editDescription = useMutation({
        mutationFn: (newDescription: string) => setTaskDescription(id, newDescription),
        onSuccess: () => {
            showSnackBar("Description updated successfully", "success", 2000);
            queryClient.invalidateQueries({ queryKey: ["taskDetails", id] });
            setFocusDescription(false);
        },
        onError: () => {
            showSnackBar("Failed to update description", "error", 2000);
        },
    });

    const handleDiscriptionEdit = () => {
        const newDescription = descriptionRef.current?.value || "";
        if (newDescription === "") {
            showSnackBar("Description Cannot be empty!", "info", 3000);
            return;
        }
        editDescription.mutate(newDescription);
    };

    useEffect(() => {
        if (focusDescription) {
            descriptionRef.current?.focus();
        } else {
            descriptionRef.current?.blur();
        }
    }, [focusDescription]);
    const { isPending, mutate } = useMutation({
        mutationKey: ["setProgress", id],
        mutationFn: () => setTaskProgress(id, progress),
    });

    if (isLoading) {
        return <TicketDetailsSkeleton />;
    }
    if (isError && !ticket) {
        return (
            <p className="py-10 text-center text-zinc-500">
                This task can't be opened. It may have been deleted, or you are no longer in its project.
            </p>
        );
    }

    return (
        <div className="pb-8 ">
            <p className="font-semibold">{ticket?.taskId}</p>
            <h1 className="text-xl">{ticket?.name}</h1>
            <div className="flex items-top gap-3 mt-4">
                <textarea
                    ref={descriptionRef}
                    className={`flex-1 mt-2 text-zinc-500 h-auto field-sizing-content max-h-80 w-[90%] py-2 px-3 focus:border border-zinc-300 rounded-md outline-none ${
                        focusDescription ? "" : "resize-none"
                    }`}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={!focusDescription}
                ></textarea>
                <button
                    aria-label="Edit description"
                    onClick={() => setFocusDescription(!focusDescription)}
                    className="mt-2"
                >
                    <Pencil size={20} />
                </button>
            </div>
            {focusDescription && (
                <div className="flex gap-3 mt-2 md:mt-5 mr-8 justify-end">
                    <button
                        className={`input-grad-btn`}
                        onClick={() => setDescription(ticket?.taskDescription || "")}
                    >
                        Reset
                    </button>
                    <button className={`input-grad-btn centered`} onClick={handleDiscriptionEdit}>
                        {editDescription.isPending ? <Spinner /> : "Save"}
                    </button>
                </div>
            )}
            {ticket?.source && <TaskSourceCard source={ticket.source} />}
            <br />
            <div className="flex-left gap-3">
                <div className={`bg-amber-400 w-3 h-3 rounded-sm`}></div>
                <p>{ticket?.status}</p>
            </div>
            <div className="flex-left gap-3">
                <div className={`${getPriorityColor(ticket?.priority)} w-3 h-3 rounded-sm`}></div>
                <p>{ticket?.priority}</p>
            </div>
            <br />
            <p>
                {formatDueDate(ticket?.dueDate, "long")}
            </p>
            <br />
            <div className="space-y-4">
                <h1 className="sub-heading">Task progress </h1>
                <p className="text-sm text-zinc-500">Shows the current task progress given by project assignee</p>
                {progress || ticket?.status != "not-started" ? (
                    <ProgressBar value={ticket?.status === "completed" ? 100 : progress} />
                ) : (
                    <p className="text-red-600">Not started</p>
                )}
                {ticket?.assignee && ticket.assignee._id === user?.id && (
                    <div>
                        <label htmlFor="progress-input">Progress percentage</label>

                        <div className="mt-3 flex gap-3 items-center ">
                            <div className="w-20  ">
                                <input
                                    value={progress}
                                    onChange={handleProgressChange}
                                    max={100}
                                    min={0}
                                    type="number"
                                    id="progress-input"
                                    className="w-10 input-field  "
                                />
                            </div>
                            <button
                                onClick={() => mutate()}
                                className="input-grad-btn grid place-items-center-safe disabled:opacity-40 disabled:!cursor-not-allowed"
                                title="Saves progress"
                                disabled={!progress}
                            >
                                {isPending ? <Spinner /> : "Push"}
                            </button>
                        </div>
                    </div>
                )}
            </div>
            <br />
            {ticket?.assignee && (
                <div className="mt-5">
                    <h1 className="sub-heading">Assignee</h1>
                    <div className="flex-left gap-2 mt-3">
                        {ticket.assignee && <UserIcon user={ticket?.assignee} />}
                        <h3 className="flex flex-col ">
                            {ticket?.assignee?.firstName} {ticket?.assignee?.lastName}
                            <p className="text-sm">{ticket?.assignee?.email}</p>
                        </h3>
                    </div>
                </div>
            )}

            {ticket?.assigner && (
                <div className="mt-5">
                    <h1 className="sub-heading">Assigner</h1>
                    <div className="flex-left gap-2 mt-3">
                        {ticket.assigner && <UserIcon user={ticket?.assigner} />}
                        <h3 className="flex flex-col ">
                            {ticket?.assigner?.firstName} {ticket?.assigner?.lastName}
                            <p className="text-sm">{ticket?.assigner?.email}</p>
                        </h3>
                    </div>
                </div>
            )}
            <br />
            <h1 className="sub-heading ">Documents and files attached</h1>
            <div className="w-full min-h-40 bg-zinc-50 mt-5 rounded-2xl grid place-items-center p-3">
                {ticket?.documents ? (
                    <ProjectDocuments
                        documents={ticket.documents}
                        id={ticket._id}
                        refetch={() => queryClient.invalidateQueries({ queryKey: ["taskDetails", id] })}
                        type="ticket"
                        className="grid-cols-1 md:grid-cols-2"
                    />
                ) : (
                    <span className="null-value-text">No docs found!</span>
                )}
                <div className="mt-2 flex w-full justify-start">
                    <UploadButton onUploadComplete={handleAddDocument} ticketId={ticket?._id} />
                </div>
            </div>
            <br />
            <div>
                {loading && (
                    <div className="w-full h-16 grid place-items-center">
                        <Spinner />
                    </div>
                )}
                <div ref={sectionRef} id="scroll_in"></div>
                <CommentForm
                    // A form of its own for each comment, so that it opens with that comment's text
                    key={selectedComment?._id ?? "new"}
                    onSubmit={
                        selectedComment
                            ? (comment) => handleEdit(selectedComment._id, comment)
                            : (comment) => handleAddComment(comment)
                    }
                    onClose={closeCommentForm}
                    isVisible={isCommentShow}
                    pre_comment={selectedComment?.comment}
                    isUpdate={!!selectedComment}
                />
                <div className="w-full flex items-center justify-between">
                    <h1 className="sub-heading">Comments</h1>
                    <button
                        onClick={() => (isCommentShow ? closeCommentForm() : setIsCommentShown(true))}
                        aria-label={isCommentShow ? "Close the comment form" : undefined}
                        className={`${isCommentShow ? "input-grad-btn-cancel" : " input-grad-btn"}`}
                    >
                        {isCommentShow ? <X /> : "New"}
                    </button>
                </div>
                <div className="mt-8">
                    {ticket?.comments.length === 0 && <span className="null-value-text">No comments found!</span>}
                    {ticket?.comments.map((comment) => (
                        <div className="border-b border-zinc-200 pb-4 mb-4 last:border-0" key={comment._id}>
                            <div className="w-full  h-full p-3 flex gap-3 hover:bg-zinc-100">
                                {comment.creator && (
                                    <div className="w-10 h-10">
                                        <UserIcon user={comment.creator} />
                                    </div>
                                )}
                                <div className="w-full">
                                    <div className="flex gap-2 items-center justify-between">
                                        <p className="text-zinc-700">{comment.creator?.firstName}</p>
                                        <div className="flex items-center">
                                            <p className="text-xs mr-3">
                                                {datePipe(comment.createdAt, comment.creator?._id === user?.id)}
                                            </p>
                                            {comment.creator?._id === user?.id && (
                                                <div className="flex">
                                                    <button
                                                        type="button"
                                                        aria-label="Edit comment"
                                                        className="cursor-pointer"
                                                        onClick={() => {
                                                            setSelectedComment(comment);
                                                            setIsCommentShown(true);
                                                        }}
                                                    >
                                                        <EditDocument
                                                            fontSize="small"
                                                            className="text-zinc-400 hover:text-black"
                                                        />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label="Delete comment"
                                                        className="cursor-pointer"
                                                        onClick={() => handleDelete(comment._id)}
                                                    >
                                                        <Delete
                                                            fontSize="small"
                                                            className="text-zinc-400 hover:text-black"
                                                        />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <p className="whitespace-pre-wrap">{comment.comment}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default DetailedTaskView;

// comment input section
export const CommentForm: React.FC<{
    /** Answers whether the comment was saved. If not, the text stays. */
    onSubmit: (comment: string) => Promise<boolean>;
    onClose?: () => void;
    pre_comment?: string;
    isUpdate?: boolean;
    isVisible?: boolean;
}> = ({ onSubmit, pre_comment, isUpdate, onClose, isVisible }) => {
    const [comment, setComment] = useState(pre_comment || "");

    return (
        <div
            className={` w-full min-h-[55vh]  md:min-h-80 bg-white  p-3 flex flex-col gap-3 items-start rounded-t-3xl shadow-top shadow-black  border border-zinc-200 absolute ${
                isVisible ? " bottom-0" : "-bottom-full"
            }   left-0 z-999  overflow-auto transition-all duration-400`}
        >
            <h1 className="font-medium text-lg mx-3 ">{pre_comment ? "Update" : "Add"} comment</h1>
            <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Type a comment..."
                className="w-full min-h-56 p-4 border-none outline-none bg-zinc-50 rounded-3xl"
            />

            <div className="w-full flex gap-5 items-center justify-end  ">
                <button onClick={() => onClose?.()} className="input-grad-btn-invert">
                    Cancel
                </button>
                <button
                    onClick={async () => {
                        if (await onSubmit(comment)) setComment("");
                    }}
                    disabled={!comment.trim()}
                    className="input-grad-btn disabled:opacity-40 disabled:!cursor-not-allowed"
                >
                    {isUpdate ? "Update" : "Post"}
                </button>
            </div>
        </div>
    );
};
