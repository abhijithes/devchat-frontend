import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import type { MessageFile } from "../../constant/messages";
import { uploadFiles } from "../../services/upload-service";
import { useSnackBar } from "../snack-bar/snack-bar-context";

const MAX_FILES = 4;

/** Files for the next message. They are uploaded as soon as they are chosen. */
export const useAttachments = () => {
    const { showSnackBar } = useSnackBar();
    // The chosen files, to show them, and what the server made of them, in the same order.
    const [previews, setPreviews] = useState<File[]>([]);
    const [uploaded, setUploaded] = useState<MessageFile[]>([]);

    const { mutate: upload, isPending: isUploading } = useMutation({
        mutationFn: uploadFiles,
        onSuccess: (files) =>
            setUploaded((prev) => [
                ...prev,
                ...files.map((file): MessageFile => ({
                    ...file,
                    type: /\.(jpg|jpeg|png|webp|gif)$/i.test(file.url) ? "image" : "document",
                })),
            ]),
        onError: (_error, files) => {
            // Without this, the message would go out without the files.
            setPreviews((prev) => prev.filter((file) => !files.includes(file)));
            showSnackBar("The files couldn't be uploaded. Please try again.", "error", 3000);
        },
    });

    const add = (files: File[]) => {
        if (previews.length + files.length > MAX_FILES) {
            showSnackBar(`You can upload a maximum of ${MAX_FILES} Files at a time.`, "error", 3000);
            return;
        }
        setPreviews([...previews, ...files]);
        upload(files);
    };

    const remove = (index: number) => {
        setPreviews((prev) => prev.filter((_, i) => i !== index));
        setUploaded((prev) => prev.filter((_, i) => i !== index));
    };

    const clear = () => {
        setPreviews([]);
        setUploaded([]);
    };

    return { previews, uploaded, isUploading, add, remove, clear };
};
