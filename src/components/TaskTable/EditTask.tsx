import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateTask } from "../../services/task-service";
import DialogueBox from "../dailogue-box/dialogueBox";
import { TaskForm } from "./TaskForm";
import type { BaseUserInfo } from "../../constant/types";
import type { Task, TaskInput } from "../../types/task";
import { useSnackBar } from "../snack-bar/snack-bar-context";

interface EditTaskProps {
    onClose: () => void;
    member: BaseUserInfo[];
    initialData: Task;
    projectId: string;
}

export const EditTask: React.FC<EditTaskProps> = ({ onClose, member, projectId, initialData }) => {
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();

    const mutateTask = useMutation({
        mutationFn: (task: TaskInput) => updateTask(projectId, initialData._id, task),
        onError: (error) => showSnackBar(`Updation Failed: ${error}`, "error", 3000),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
            showSnackBar("Task Updated Successfully", "success", 3000);
            onClose();
        },
    });

    return (
        <DialogueBox onClose={onClose}>
            <TaskForm
                onSubmit={mutateTask.mutate}
                onClose={onClose}
                members={member}
                initialData={initialData}
                isLoading={mutateTask.isPending}
            />
        </DialogueBox>
    );
};
