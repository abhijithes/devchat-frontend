import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createTask } from "../../services/task-service";
import DialogueBox from "../dailogue-box/dialogueBox";
import { TaskForm } from "./TaskForm";
import type { BaseUserInfo } from "../../constant/types";
import type { TaskInput } from "../../types/task";
import { useSnackBar } from "../snack-bar/snack-bar-context";

interface AddTaskProps {
    onClose: () => void;
    member: BaseUserInfo[];
    projectId: string;
}

export const AddTask: React.FC<AddTaskProps> = ({ onClose, member, projectId }) => {
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();
    const mutation = useMutation({
        mutationFn: (task: TaskInput) => createTask(projectId, task),
        onError: (error) => {
            showSnackBar(`Task Creation Failed: ${error}`, "error", 3000);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
            showSnackBar("Task Created Successfully", "success", 3000);
            onClose();
        },
    });
    return (
        <DialogueBox onClose={onClose}>
            <TaskForm onSubmit={mutation.mutate} onClose={onClose} members={member} isLoading={mutation.isPending} />
        </DialogueBox>
    );
};
