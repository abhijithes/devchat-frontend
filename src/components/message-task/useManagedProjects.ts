import { useQuery } from "@tanstack/react-query";
import { getProjectNames } from "../../services/project-service";
import type { ProjectNames } from "../../types/project";

const managed = ({ projects, assignedProjects }: ProjectNames) =>
    [...projects, ...assignedProjects].filter(({ role }) => role === "owner" || role === "manager");

/** The projects this person may create tasks in. The same data as in the side bar, without its loader. */
export const useManagedProjects = () => {
    const { data = [] } = useQuery({
        queryKey: ["projects"],
        queryFn: getProjectNames,
        staleTime: 5 * 60 * 1000,
        select: managed,
    });
    return data;
};
