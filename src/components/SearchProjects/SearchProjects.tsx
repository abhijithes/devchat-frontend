import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { savePins } from "../../services/user-service";
import type { Profile } from "../../types/user";
import DialogueBox from "../dailogue-box/dialogueBox";
import { useSnackBar } from "../snack-bar/snack-bar-context";

const MAX_PINS = 6;

interface SearchProjectsProps {
    user: Profile;
    onClose: () => void;
    /** Loads the profile again, with the new pins. */
    refetch: () => Promise<unknown>;
}

/** Chooses which projects your profile shows. */
export const SearchProjects = ({ user, onClose, refetch }: SearchProjectsProps) => {
    const { showSnackBar } = useSnackBar();
    const [search, setSearch] = useState("");
    const [pinned, setPinned] = useState(() => user.pinnedProjects.flatMap(({ project }) => project?._id ?? []));

    // The ones that were pinned when this opened come first.
    const projects = useMemo(() => {
        const wasPinned = (id: string) => user.pinnedProjects.some(({ project }) => project?._id === id);
        return [...user.createdProjects, ...user.assignedProjects].sort(
            (a, b) => Number(wasPinned(b._id)) - Number(wasPinned(a._id)),
        );
    }, [user]);

    // A pinned one stays in sight while searching.
    const shown = projects.filter(
        ({ _id, name }) => name.toLowerCase().includes(search.toLowerCase()) || pinned.includes(_id),
    );

    const togglePin = (id: string) => {
        if (pinned.includes(id)) setPinned(pinned.filter((other) => other !== id));
        else if (pinned.length >= MAX_PINS) alert(`You can only pin up to ${MAX_PINS} projects.`);
        else setPinned([...pinned, id]);
    };

    const handleSubmit = async () => {
        try {
            const pins = projects
                .filter(({ _id }) => pinned.includes(_id))
                .map(({ _id }) => ({
                    project: _id,
                    role: user.createdProjects.some((own) => own._id === _id) ? "owner" : "member",
                }));
            await savePins(user._id, pins);
            await refetch();
            onClose();
            showSnackBar("Pinned projects updated successfully", "success", 3000);
        } catch (err) {
            console.error(err);
            showSnackBar("Your pins couldn't be saved. Please try again.", "error", 3000);
        }
    };

    return (
        <DialogueBox onClose={onClose} className="sm:min-w-120" heading="Edit pinned projects">
            <div className="w-full h-120 flex flex-col">
                <p className="text-sm max-w-[80%] text-gray-700">
                    Select up to six projects you'd like to show to anyone.
                </p>
                <div className="relative h-8 mb-5">
                    <input
                        type="text"
                        aria-label="Search your projects"
                        className="h-full w-full my-2 px-2 pl-8 border border-accent rounded-sm focus:outline-0"
                        onChange={(e) => setSearch(e.target.value)}
                    />
                    <Search className=" absolute left-1 top-1/2 -translate-y-1/5" color="gray" />
                </div>
                <div className="h-90 overflow-auto">
                    {shown.map(({ _id, name }) => (
                        <label className="mb-2 flex items-center" key={_id}>
                            <input
                                type="checkbox"
                                name="project"
                                className="mr-2 w-4 h-4"
                                checked={pinned.includes(_id)}
                                onChange={() => togglePin(_id)}
                            />
                            <svg aria-hidden="true" height="16" viewBox="0 0 16 16" width="16" className="mr-1">
                                <path d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z"></path>
                            </svg>
                            <p className="flex-1">{name}</p>
                        </label>
                    ))}
                </div>
                <button
                    className="bg-accent py-2 px-3 rounded-sm text-white max-w-30 font-semibold self-end"
                    onClick={handleSubmit}
                >
                    Save pins
                </button>
            </div>
        </DialogueBox>
    );
};
