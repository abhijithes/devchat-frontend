import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { uploadFiles } from "../../services/upload-service";
import { getProfile, updateProfile } from "../../services/user-service";
import type { Profile, ProfileChanges } from "../../types/user";
import { getUserPublicInfo, setUserPublicInfo } from "../../utils/token";
import { useSnackBar } from "../snack-bar/snack-bar-context";

/** Your own profile. What you type goes into the loaded profile, and `save` sends it. */
export const useProfileEditor = (id: string, onSaved: () => void) => {
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();
    const [preview, setPreview] = useState<string | null>(null);

    const { data: user, isLoading, refetch } = useQuery({
        queryKey: ["user", id],
        queryFn: () => getProfile(id),
        // The fields being edited are kept in this query, so loading it again would undo them.
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

    const edit = (changes: ProfileChanges) =>
        queryClient.setQueryData<Profile>(["user", id], (old) => old && { ...old, ...changes });

    const saving = useMutation({
        mutationFn: (changes: ProfileChanges) => updateProfile(id, changes),
        onSuccess: (saved) => {
            // The answer has no project lists, and the pins only as ids, so those stay as they were.
            queryClient.setQueryData<Profile>(
                ["user", id],
                (old) => old && { ...old, ...saved, pinnedProjects: old.pinnedProjects },
            );
            onSaved();
            const { firstName, lastName, email, profilePicture } = saved;
            setUserPublicInfo({ ...getUserPublicInfo(), id, firstName, lastName, email, profilePicture });
            showSnackBar("Profile saved", "success", 3000);
        },
        onError: (error) => {
            console.error("Error updating profile:", error.message);
            showSnackBar("Your profile couldn't be saved. Please try again.", "error", 3000);
        },
    });

    const uploading = useMutation({
        mutationFn: async (file: File) => {
            setPreview(URL.createObjectURL(file));
            const [{ url }] = await uploadFiles([file]);
            await saving.mutateAsync({ profilePicture: url });
            showSnackBar("Picture saved. The menu shows it after the next reload.", "success", 4000);
        },
        onError: (error) => {
            console.error("Error uploading profile picture:", error.message);
            setPreview(null);
            showSnackBar("Your picture couldn't be saved. Please try again.", "error", 3000);
        },
    });

    return {
        user,
        preview,
        isLoading,
        isSaving: saving.isPending,
        isUploading: uploading.isPending,
        edit,
        save: () => user && saving.mutate(user),
        savePicture: uploading.mutate,
        reload: refetch,
    };
};
