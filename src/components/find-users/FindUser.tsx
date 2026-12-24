import { Check, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import type { BaseUserInfo } from "../../constant/types";

interface FindUserProps {
    users: BaseUserInfo[];
    onUserSelect: (user: BaseUserInfo) => void;
    /** The email of the person who is chosen already. */
    defaultValue?: string;
}

/** Finds one of these people by email. */
const FindUser = ({ users, onUserSelect, defaultValue = "" }: FindUserProps) => {
    const [selectedId, setSelectedId] = useState<string>();
    const [filtered, setFiltered] = useState(users);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [input, setInput] = useState(defaultValue);

    // Debounce search filtering
    useEffect(() => {
        const timeout = setTimeout(() => {
            const search = input.toLowerCase();
            setFiltered(users.filter((user) => user.email.toLowerCase().includes(search)));
        }, 200);

        return () => clearTimeout(timeout);
    }, [input, users]);

    const handleSelectUser = (user: BaseUserInfo) => {
        setSelectedId(user._id);
        setInput(user.email);
        onUserSelect(user);
    };

    return (
        <div className="w-full h-max max-h-36 mt-1 overflow-auto bg-inherit">
            <div className="w-full flex bg-gray-50 rounded-lg p-2 border border-zinc-300 sticky top-0">
                <input
                    type="text"
                    required
                    className="w-full outline-none"
                    placeholder="Search user..."
                    onChange={(e) => {
                        setInput(e.target.value);
                        setDropdownOpen(true);
                    }}
                    value={input}
                />
                <button
                    type="button"
                    aria-label={dropdownOpen ? "Close the list" : "Show everyone"}
                    aria-expanded={dropdownOpen}
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="ml-2  hover:bg-zinc-800 hover:text-white grid place-items-center p-1 rounded cursor-pointer"
                >
                    {dropdownOpen ? <Check size={17} /> : <ChevronDown size={17} />}
                </button>
            </div>

            {dropdownOpen &&
                filtered.map((user) => (
                    <button
                        type="button"
                        key={user._id}
                        aria-pressed={user._id === selectedId}
                        className={`block w-full text-left p-2 border-b border-gray-300 mt-2 cursor-pointer ${
                            user._id === selectedId ? "bg-zinc-300" : "hover:bg-gray-100"
                        }`}
                        onClick={() => handleSelectUser(user)}
                    >
                        {user.email}
                    </button>
                ))}
        </div>
    );
};

export default FindUser;
