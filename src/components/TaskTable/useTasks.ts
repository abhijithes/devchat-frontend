import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getTasks, setTaskField, type TaskQuery } from "../../services/task-service";
import type { TaskPage } from "../../types/task";
import { useSnackBar } from "../snack-bar/snack-bar-context";

export interface TaskFieldChange {
    id: string;
    field: "status" | "priority";
    value: string;
}

/** One page of a project's tasks, and changing a status or priority in it. */
export const useTasks = (projectId: string, query: TaskQuery) => {
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();
    const queryKey = ["tasks", projectId, query];

    const { data, isLoading, isError } = useQuery({
        queryKey,
        queryFn: () => getTasks(projectId, query),
        placeholderData: (prev) => prev,
        staleTime: 1000 * 60,
    });

    const { mutate: setField } = useMutation({
        mutationFn: ({ id, field, value }: TaskFieldChange) => setTaskField(projectId, id, field, value),
        // Shown at once, and taken back when the server refuses it
        onMutate: async ({ id, field, value }) => {
            await queryClient.cancelQueries({ queryKey });
            const before = queryClient.getQueryData<TaskPage>(queryKey);
            queryClient.setQueryData<TaskPage>(
                queryKey,
                (old) =>
                    old && {
                        ...old,
                        data: old.data.map((task) => (task._id === id ? { ...task, [field]: value } : task)),
                    },
            );
            return { queryKey, before };
        },
        onError: (error, _change, context) => {
            if (context?.before) queryClient.setQueryData(context.queryKey, context.before);
            showSnackBar(`Failed to update: ${error.message}`, "error", 3000);
        },
        onSuccess: (_data, { field }) => showSnackBar(`${field} updated Successfully`, "success", 3000),
        onSettled: (_data, _error, _change, context) =>
            queryClient.invalidateQueries({ queryKey: context?.queryKey ?? queryKey }),
    });

    return { page: data, isLoading, isError, setField };
};
