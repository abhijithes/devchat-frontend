import { useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import UploadButton from "../../components/buttons/uploudbtn";
import ProjectDocuments from "../../components/projectDocuments/projectDocuments";
import { useLoader } from "../../contexts/GlobalLoaderContext";
import { errorMessage } from "../../utils/error-message";
import CheckUserRole from "../../components/check-user-role/CheckUserRole";
import { EllipsisVertical } from "lucide-react";
import { useSnackBar } from "../../components/snack-bar/snack-bar-context";
import AddProject from "../../components/AddProject";
import { deleteProject, getProject, setProjectStatus } from "../../services/project-service";
import { toDocument, type UploadedFile } from "../../services/upload-service";
import DeleteConfirmation from "../../components/Conformation/DeleteConformation";
import { ProjectTeam } from "../../components/project/ProjectTeam";
import { TicketList } from "../../components/project/TicketList";
import type { Project } from "../../types/project";

const Viewproject = () => {
    const { id } = useParams<{ id: string }>();
    const queryClient = useQueryClient();
    const { showLoader, hideLoader } = useLoader();
    const [showDialogue, setShowDialogue] = useState<"" | "delete" | "update">("");
    const [showOptions, setShowOptions] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const navigate = useNavigate();
    const { showSnackBar } = useSnackBar();

    const {
        data: project,
        isLoading,
        error,
        refetch,
    } = useQuery({
        queryKey: ["project", id],
        queryFn: async () => {
            if (!id) throw new Error("Project ID is required");

            showLoader();
            try {
                return await getProject(id);
            } finally {
                hideLoader();
            }
        },
        enabled: !!id,
        staleTime: 5 * 60 * 1000, // 5 minutes
    });

    /** Shows a new file at once. It is saved already. */
    const handleFileUpload = (file: UploadedFile) =>
        queryClient.setQueryData<Project>(
            ["project", id],
            (old) => old && { ...old, documents: [...(old.documents ?? []), toDocument(file)] },
        );

    const projectStatusUpdate = useMutation({
        mutationFn: ({ _id, status }: Project) => setProjectStatus(_id, !status),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["project", id] });
            showSnackBar("Project status updated successfully", "success", 3000);
        },
        onError: (error) => {
            console.error("Error updating project status:", error);
            showSnackBar("Failed to update project status", "error", 3000);
        },
    });

    const projectDeletion = useMutation({
        mutationFn: ({ _id }: Project) => deleteProject(_id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["projects"] });
            showSnackBar("Project deleted successfully", "success", 3000);
            navigate("/select-project");
        },
        onError: (error) => {
            console.error("Error deleting project:", error);
            showSnackBar("Failed to delete project", "error", 3000);
        },
    });

    const closeDialogue = () => setShowDialogue("");

    if (isLoading) return <div className="flex justify-center items-center h-64">Loading...</div>;

    if (error)
        return (
            <div className="flex justify-center items-center h-64 text-red-600">
                Error: {errorMessage(error, "Failed to load project")}
            </div>
        );

    if (!project) return <div className="flex justify-center items-center h-64">Project not found</div>;

    return (
        <div className="font-family w-full h-full sm:p-4 md:p-6 lg:p-8 overflow-auto">
            {/* Header */}
            <div className="top-section">
                <div className="head flex justify-between items-start gap-4 md:gap-0 sticky top-0 bg-white z-10">
                    <div className="flex flex-col">
                        <h1 className="text-xl sm:text-2xl md:text-3xl font-semibold capitalize">{project.name}</h1>
                        <p className="md:pt-3 opacity-80 text-xs md:text-base font-medium">
                            {new Date(project.createdAt || "").toLocaleDateString("en-US", {
                                weekday: "long",
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                            })}
                        </p>
                    </div>
                    <div className="flex items-center gap-6 relative">
                        <p className="hidden lg:block sm:text-xl font-semibold">
                            Expected time: {project.expectedDays} Days
                        </p>
                        <CheckUserRole userRole={project.userRole}>
                            <>
                                <button
                                    type="button"
                                    aria-label="Project options"
                                    aria-expanded={showOptions}
                                    className="cursor-pointer"
                                    onClick={() => setShowOptions((prev) => !prev)}
                                >
                                    <EllipsisVertical />
                                </button>
                                <div
                                    className={`absolute right-3 top-5 md:top-8 w-48 bg-white border border-gray-200 rounded shadow-lg z-40 transform transition-all duration-200 ease-out
    ${
        showOptions
            ? "opacity-100 scale-100 visible"
            : "opacity-0 scale-10 invisible translate-y-[-50%] translate-x-[50%]"
    }`}
                                >
                                    <button
                                        className="px-4 text-left w-full py-2 text-gray-800 hover:bg-gray-200"
                                        onClick={() => setShowDialogue("update")}
                                    >
                                        Update Project
                                    </button>
                                    <button
                                        className="px-4 text-left w-full py-2 text-gray-800 hover:bg-gray-200"
                                        onClick={() => projectStatusUpdate.mutate(project)}
                                    >
                                        {project.status ? "Deactivate Project" : "Activate Project"}
                                    </button>
                                    <button
                                        className="px-4 text-left w-full py-2 text-red-800 hover:bg-gray-200"
                                        onClick={() => setShowDialogue("delete")}
                                    >
                                        Delete Project
                                    </button>
                                </div>
                            </>
                        </CheckUserRole>
                    </div>
                </div>

                {/* Description */}
                <div className="description my-5 flex flex-col">
                    <p className="block lg:hidden text-sm md:text-xl font-semibold self-end">
                        Expected time: {project.expectedDays} Days
                    </p>
                    <p
                        className={`text-base sm:pt-3 mt-2 opacity-60 whitespace-pre-wrap text-justify transition-all duration-300 ease-in-out ${
                            isExpanded ? "" : "line-clamp-5 md:line-clamp-none"
                        }`}
                    >
                        {project.description}
                    </p>
                    {project.description.length > 300 && (
                        <button
                            onClick={() => setIsExpanded((prev) => !prev)}
                            className="text-blue-600 hover:underline text-sm font-medium block md:hidden self-start"
                        >
                            {isExpanded ? "Read Less" : "Read More"}
                        </button>
                    )}
                </div>

                {/* Project Documents */}
                <h2 className="text-lg font-bold mt-10">Project Documents</h2>
                <ProjectDocuments
                    documents={project.documents}
                    className="w-full my-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 "
                    id={project._id}
                    refetch={refetch}
                />

                {/* Upload Documents */}
                <div className="space-y-4">
                    <UploadButton onUploadComplete={handleFileUpload} />
                </div>
            </div>
            {/* Bottom Section */}
            <div className="bottom-section mt-10 flex flex-col lg:flex-row gap-6 md:gap-8 lg:gap-10">
                <ProjectTeam project={project} />

                <TicketList projectId={project._id} userRole={project.userRole} />
            </div>
            {showDialogue === "update" && (
                <AddProject
                    onClose={closeDialogue}
                    initialData={{
                        projectId: project._id,
                        name: project.name,
                        expectedDays: project.expectedDays ?? "",
                        description: project.description,
                    }}
                />
            )}
            {showDialogue === "delete" && (
                <DeleteConfirmation
                    message={`Are you sure to delete project ${project.name}? This action cannot be undone.`}
                    onCancel={closeDialogue}
                    onConfirm={() => {
                        projectDeletion.mutate(project);
                        closeDialogue();
                    }}
                />
            )}
        </div>
    );
};

export default Viewproject;
