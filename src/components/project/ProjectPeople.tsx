import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { BaseUserInfo } from "../../constant/types";
import { searchUsers } from "../../services/user-service";
import { getMyId } from "../../utils/token";

const COLORS = ["#3b5998", "#00acee", "#ff69b4", "#ffa500", "#4caf50"];

interface ProjectPeopleProps {
    people: BaseUserInfo[];
    onChange: (people: BaseUserInfo[]) => void;
    disabled: boolean;
}

/** Finds and chooses the people of a new project. */
export const ProjectPeople = ({ people, onChange, disabled }: ProjectPeopleProps) => {
    const myId = getMyId() ?? "";
    const [searchTerm, setSearchTerm] = useState("");

    const {
        data = [],
        isLoading: loadingUsers,
        isError: searchError,
    } = useQuery({
        queryKey: ["users", myId, searchTerm],
        queryFn: () => searchUsers(myId, searchTerm),
        enabled: searchTerm.trim().length > 0,
        staleTime: 1000 * 60 * 5, // 5 minutes
    });

    // Without the ones that are chosen already, and first the ones that begin with the text
    const beginsWithText = (user: BaseUserInfo) => user.email.toLowerCase().startsWith(searchTerm.toLowerCase());
    const filteredUsers = data
        .filter((user) => !people.some((chosen) => chosen._id === user._id))
        .sort((a, b) => Number(beginsWithText(b)) - Number(beginsWithText(a)) || a.email.localeCompare(b.email));

    const addUser = (user: BaseUserInfo) => {
        onChange([...people, user]);
        setSearchTerm("");
    };

    return (
        <div className="mb-6">
            <h3 className="block text-gray-700 mb-2">Peoples</h3>
            <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6 items-start">
                {/* Selected users */}
                <div className="flex flex-wrap gap-3">
                    {people.map((user, idx) => (
                        <button
                            type="button"
                            key={user._id}
                            disabled={disabled}
                            className={`w-10 h-10 flex items-center justify-center rounded-full text-white font-bold text-lg ${
                                disabled ? "cursor-not-allowed" : "cursor-pointer"
                            }`}
                            style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                            title={disabled ? "Upload in progress" : "Click to remove"}
                            aria-label={`Remove ${user.email}`}
                            onClick={() => onChange(people.filter((other) => other._id !== user._id))}
                        >
                            {user.email[0].toUpperCase()}
                        </button>
                    ))}
                </div>

                {/* Search box + results */}
                <div className="flex-1 relative">
                    <input
                        type="text"
                        placeholder="Search person / group"
                        className="w-full p-3 bg-gray-200 outline-zinc-300 border border-gray-300 rounded-t-lg text-gray-700"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        disabled={disabled}
                    />
                    {searchTerm && (
                        <div className="absolute w-full bg-white border border-gray-300 rounded-b-lg max-h-60 overflow-y-auto z-50 shadow-lg">
                            {loadingUsers ? (
                                <div className="text-gray-500 text-sm p-2">Loading...</div>
                            ) : searchError ? (
                                <div className="text-red-500 text-sm p-2">Error loading users</div>
                            ) : filteredUsers.length > 0 ? (
                                filteredUsers.map((user) => (
                                    <button
                                        type="button"
                                        key={user._id}
                                        className="block w-full text-left py-2 px-3 cursor-pointer hover:bg-blue-100 text-gray-800 border-b border-gray-100 last:border-b-0"
                                        onClick={() => addUser(user)}
                                    >
                                        {user.email}
                                    </button>
                                ))
                            ) : (
                                <div className="text-gray-500 text-sm p-2">No users found</div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
