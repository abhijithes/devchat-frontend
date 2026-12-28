import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { BaseUserInfo } from "../../constant/types";
import { removePerson } from "../../services/project-service";
import type { Project } from "../../types/project";
import { errorMessage } from "../../utils/error-message";
import AddUser from "../AddUser/adduser";
import CheckUserRole from "../check-user-role/CheckUserRole";
import DialogueBox from "../dailogue-box/dialogueBox";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import UserIcon from "../userIcon/usericon";

type Role = "member" | "manager";

interface PeopleProps {
    people?: BaseUserInfo[];
    userRole: Project["userRole"];
    onAdd: () => void;
    onRemove: (userId: string) => void;
}

const People = ({ people = [], userRole, onAdd, onRemove }: PeopleProps) => (
    <div className="flex flex-wrap gap-4 pb-4">
        {people.map((user) => (
            <div className="relative group" key={user._id}>
                <UserIcon user={user} />
                <CheckUserRole userRole={userRole}>
                    <div className="hidden group-hover:block group-focus-within:block absolute left-0  w-48 bg-white border border-gray-200 rounded shadow-lg z-40">
                        <Link
                            to={`/viewprofile/${user._id}`}
                            className="block px-4 py-2 text-gray-800 hover:bg-gray-200"
                        >
                            View Profile
                        </Link>
                        <button
                            className="w-full text-left block px-4 py-2 text-red-800 hover:bg-gray-200"
                            onClick={() => onRemove(user._id)}
                        >
                            Remove user
                        </button>
                    </div>
                </CheckUserRole>
            </div>
        ))}
        <CheckUserRole userRole={userRole}>
            <button type="button" className="text-sm cursor-pointer" onClick={onAdd}>
                Add more
            </button>
        </CheckUserRole>
    </div>
);

/** The members and managers of a project, and adding or removing them. */
export const ProjectTeam = ({ project }: { project: Project }) => {
    const queryClient = useQueryClient();
    const { showSnackBar } = useSnackBar();
    const [adding, setAdding] = useState<Role | null>(null);

    const { mutate: remove } = useMutation({
        mutationFn: ({ role, userId }: { role: Role; userId: string }) => removePerson(project._id, role, userId),
        onSuccess: (_data, { role }) => {
            queryClient.invalidateQueries({ queryKey: ["project", project._id] });
            showSnackBar(
                role === "member" ? "Member deleted successfully!" : "Manager deleted successfully",
                "success",
                3000,
            );
        },
        onError: (error) => {
            console.error("Error removing member:", error);
            showSnackBar(errorMessage(error, "This person couldn't be removed. Please try again."), "error", 3000);
        },
    });

    const peopleProps = (role: Role) => ({
        userRole: project.userRole,
        onAdd: () => setAdding(role),
        onRemove: (userId: string) => remove({ role, userId }),
    });

    return (
        <div className="people border rounded-2xl border-zinc-200 p-5 flex flex-col gap-6 w-full lg:w-3/4">
            <div className="contributers">
                <p className="text-lg font-semibold">Contributors</p>
                <div className="allmembers mt-3 bg-primary p-3 rounded-2xl">
                    <p className="pb-3">All members</p>
                    <People people={project.assignedUsersData} {...peopleProps("member")} />
                </div>
                <div className="managers mt-3 p-3 bg-primary rounded-2xl">
                    <p className="pb-3">Managers</p>
                    <People people={project.managersData} {...peopleProps("manager")} />
                </div>
            </div>

            <div className="groups bg-primary p-3 rounded-2xl">
                <p className="text-lg font-semibold">Groups</p>
                <div className="flex flex-wrap gap-4 pb-3">
                    <span className="text-xs">No groups found</span>
                    <CheckUserRole userRole={project.userRole}>
                        <button
                            type="button"
                            className="text-sm cursor-pointer"
                            onClick={() => showSnackBar("This part is under Construction", "info", 3000)}
                        >
                            Add more
                        </button>
                    </CheckUserRole>
                </div>
            </div>

            {adding && (
                <DialogueBox onClose={() => setAdding(null)} className="lg:w-[40vw]">
                    <AddUser
                        projectid={project._id}
                        usertype={adding}
                        currentMembers={project.assignedUsersData}
                        ownerId={project.createdBy}
                    />
                </DialogueBox>
            )}
        </div>
    );
};
