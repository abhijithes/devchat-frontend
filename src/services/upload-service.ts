import { endpoints } from "../constant/constant";
import type { StoredDocument } from "../types/project";
import api from "../utils/axios";

export interface UploadedFile {
    url: string;
    public_id: string;
    originalName: string;
    duration?: number;
}

export const uploadFiles = async (files: File[]): Promise<UploadedFile[]> => {
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));

    const { data } = await api.post<{ files: UploadedFile[] }>(endpoints.upload, formData, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return data.files;
};

/** An uploaded file, the way projects and tasks keep it. */
export const toDocument = ({ public_id, originalName, url }: UploadedFile): StoredDocument => ({
    fileName: public_id,
    originalName,
    fileUrl: url,
});
