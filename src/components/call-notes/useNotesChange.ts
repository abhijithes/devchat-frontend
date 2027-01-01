import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../../utils/error-message";
import { useSnackBar } from "../snack-bar/snack-bar-context";

/** A change to the notes of a call in this chat. Everyone else hears about it from the server. */
export const useNotesChange = (roomId: string, failure: string) => {
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();
    return useMutation({
        mutationFn: (change: () => Promise<void>) => change(),
        // Waits for the calls, so that a button doesn't come back for a moment.
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["callLogs", roomId] }),
        onError: (error) => showSnackBar(errorMessage(error, failure), "error", 3000),
    });
};
