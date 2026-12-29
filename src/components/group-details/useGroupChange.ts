import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../../utils/error-message";
import { useSnackBar } from "../snack-bar/snack-bar-context";

interface GroupChangeOptions<Input> {
    /** Runs once it is saved, before the chat list loads again. */
    onSaved: (input: Input) => void;
    /** Shown when the server gives no reason. */
    failed: string;
}

/** Changes a group on the server, and then loads the chat list with it. */
export const useGroupChange = <Input,>(change: (input: Input) => Promise<void>, { onSaved, failed }: GroupChangeOptions<Input>) => {
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();

    return useMutation({
        mutationFn: change,
        onSuccess: (_answer, input) => {
            onSaved(input);
            return queryClient.invalidateQueries({ queryKey: ["chatList"] });
        },
        onError: (error) => showSnackBar(errorMessage(error, failed), "error", 3000),
    });
};
