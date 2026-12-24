import { useState } from "react";
import { X } from "lucide-react";
import { useLoader } from "../contexts/GlobalLoaderContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createProject, updateProject } from "../services/project-service";
import { toDocument, uploadFiles } from "../services/upload-service";
import type { BaseUserInfo } from "../constant/types";
import type { NewProject, ProjectChanges, StoredDocument } from "../types/project";
import { errorMessage } from "../utils/error-message";
import { ProjectFiles } from "./project/ProjectFiles";
import { ProjectPeople } from "./project/ProjectPeople";
import { useSnackBar } from "./snack-bar/snack-bar-context";

interface AddProjectProps {
    onClose: () => void;
    initialData?: {
        projectId: string;
        name: string;
        expectedDays: number | "";
        description: string;
    };
}

const AddProject: React.FC<AddProjectProps> = ({ onClose, initialData }) => {
    const [projectName, setProjectName] = useState(initialData?.name || "");
    const [expectedDays, setExpectedDays] = useState<number | "">(initialData?.expectedDays || 0);
    const [projectDescription, setProjectDescription] = useState(initialData?.description || "");
    const [selectedUsers, setSelectedUsers] = useState<BaseUserInfo[]>([]);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const { showLoader, hideLoader } = useLoader();
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();

    // File upload mutation
    const fileUploadMutation = useMutation({
        mutationFn: async (files: File[]) => {
            return (await uploadFiles(files)).map(toDocument);
        },
        onError: (error) => {
            console.error("File upload error:", error);
            showSnackBar("File upload failed", "error", 3000);
        },
    });

    // Project creation mutation
    const createProjectMutation = useMutation({
        mutationFn: async (projectData: NewProject) => {
            showLoader();
            await createProject(projectData);
        },
        onSuccess: () => {
            showSnackBar("Project created successfully", "success", 3000);

            // Invalidate projects query to refresh the list
            queryClient.invalidateQueries({ queryKey: ["projects"] });

            onClose();
        },
        onError: (error: Error) => {
            console.error("Project creation error:", error);
            showSnackBar("Project creation failed", "error", 3000);
        },
        onSettled: () => {
            hideLoader();
        },
    });

    const projectUpdate = useMutation({
        mutationFn: async ({ projectId, ...changes }: ProjectChanges & { projectId: string }) => {
            showLoader();
            await updateProject(projectId, changes);
        },
        onSuccess: (_data, { projectId }) => {
            showSnackBar("Project updated successfully", "success", 3000);
            queryClient.invalidateQueries({ queryKey: ["projects"] });
            queryClient.invalidateQueries({ queryKey: ["project", projectId] });
            onClose();
        },
        onError: (error: Error) => {
            console.error("Project update error:", error);
            showSnackBar("Project update failed", "error", 3000);
        },
        onSettled: () => {
            hideLoader();
        },
    });

    const uploading = fileUploadMutation.isPending || createProjectMutation.isPending;

    // Combined upload and create project handler
    const handleSubmit = async () => {
        if (!projectName) return alert("Project name required");
        if (!expectedDays) return alert("Expected days required");
        if (selectedUsers.length === 0) return alert("Select at least one user");

        try {
            let uploadedDocuments: StoredDocument[] = [];

            // Upload files first if any
            if (selectedFiles.length > 0) {
                uploadedDocuments = await fileUploadMutation.mutateAsync(selectedFiles);
            }

            // Create project with uploaded documents
            const newProject: NewProject = {
                name: projectName,
                expectedDays: Number(expectedDays),
                assignedUsers: selectedUsers.map((u) => u._id),
                description: projectDescription,
                documents: uploadedDocuments,
            };

            await createProjectMutation.mutateAsync(newProject);
        } catch (error) {
            console.error("Submit error:", error);
            // Error handling is done in mutation onError callbacks
        }
    };

    return (
        <div className="fixed inset-0 bg-overlay/40 flex items-center justify-center z-40 p-4 mt-20 md:mt-0 overflow-auto">
            <div className="bg-white w-full max-w-4xl  rounded-xl shadow-xl mt-5 relative p-6 animate-slideIn max-h-[95vh] overflow-y-auto">
                {/* Close button */}
                <button
                    onClick={onClose}
                    aria-label="Close"
                    className="absolute top-3 right-3 text-gray-500 hover:text-black"
                    disabled={uploading}
                >
                    <X size={20} />
                </button>

                <h2 className="text-2xl font-poppins mb-6">{initialData ? "Update Project" : "Add Project"}</h2>

                {/* Error Messages */}
                {(fileUploadMutation.isError || createProjectMutation.isError) && (
                    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-800 text-sm">
                        {errorMessage(
                            fileUploadMutation.error ?? createProjectMutation.error,
                            fileUploadMutation.isError ? "Upload failed" : "Failed to create project",
                        )}
                    </div>
                )}

                {/* Project Fields */}
                <div className="flex flex-col md:flex-row md:gap-6">
                    {/* Left side */}
                    <div className="w-full md:w-1/2">
                        <div className="mb-4">
                            <label className="block text-black">Project name</label>
                            <input
                                type="text"
                                placeholder="Project name"
                                className="w-full mt-1 border border-gray-300 px-3 py-2 bg-gray-200 outline-zinc-300"
                                value={projectName}
                                onChange={(e) => setProjectName(e.target.value)}
                                disabled={uploading}
                            />
                        </div>
                        <div className="mb-6">
                            <input
                                type="number"
                                placeholder="Expected time in days"
                                className="w-full mt-1 border border-gray-300 px-3 py-2 bg-gray-200 outline-zinc-300"
                                value={expectedDays}
                                min={0}
                                onChange={(e) => setExpectedDays(e.target.value ? Number(e.target.value) : "")}
                                disabled={uploading}
                            />
                        </div>
                    </div>

                    {/* Right side */}
                    <div className="w-full md:w-1/2">
                        <label className="block text-black">Project description</label>
                        <textarea
                            placeholder="Enter project description..."
                            className="w-full h-32 md:h-[90%] mt-1 border border-gray-300 px-3 py-2 bg-gray-200 outline-zinc-300 resize-none"
                            value={projectDescription}
                            onChange={(e) => setProjectDescription(e.target.value)}
                            disabled={uploading}
                        />
                    </div>
                </div>

                {/* Document Upload */}
                {initialData ? null : (
                    <>
                        <ProjectFiles files={selectedFiles} onChange={setSelectedFiles} disabled={uploading} />
                        <ProjectPeople people={selectedUsers} onChange={setSelectedUsers} disabled={uploading} />
                    </>
                )}

                {/* Submit Button */}
                <button
                    onClick={() => {
                        if (initialData) {
                            projectUpdate.mutate({
                                projectId: initialData.projectId,
                                name: projectName,
                                expectedDays,
                                description: projectDescription,
                            });
                        } else {
                            handleSubmit();
                        }
                    }}
                    disabled={uploading}
                    className={`bg-black text-white px-10 py-3 rounded-md w-full transition-all md:mt-10 ${
                        uploading ? "opacity-50 cursor-not-allowed" : "hover:bg-gray-800"
                    }`}
                >
                    {initialData
                        ? uploading
                            ? "Updating Project..."
                            : "Update Project"
                        : uploading
                        ? "Creating Project..."
                        : "Start"}
                </button>
            </div>
        </div>
    );
};

export default AddProject;
