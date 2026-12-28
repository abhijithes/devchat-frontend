import type { BaseUserInfo } from "../constant/types";
import type { PinnedProject, ProjectSummary } from "./project";

/** What the browser keeps about the signed-in person. It has `id`, while people from the server have `_id`. */
export interface SignedInUser {
    id: string;
    firstName: string;
    lastName?: string;
    email: string;
    profilePicture?: string;
}

export interface SocialLink {
    field: string;
    link: string;
}

/** Someone else's profile, as everyone sees it. */
export interface PublicProfile extends BaseUserInfo {
    about?: string;
    createdAt: string;
    location?: string;
    socials?: SocialLink[];
    pinnedProjects: PinnedProject[];
}

/** Your own profile, with the projects you can pin. */
export interface Profile extends PublicProfile {
    updatedAt: string;
    createdProjects: ProjectSummary[];
    assignedProjects: ProjectSummary[];
}

/** The fields of a profile that can be changed. */
export type ProfileChanges = Partial<
    Pick<Profile, "firstName" | "lastName" | "email" | "about" | "location" | "socials" | "profilePicture">
>;
