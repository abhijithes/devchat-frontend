import { useEffect, useState } from "react";
import { getUserslist } from "../../services/chat-service";
import UserIcon from "../userIcon/usericon";
import Spinner from "../loaders/Spinner";
import { Add, SentimentDissatisfied } from "@mui/icons-material";
import DvcCheckBox from "../buttons/CheckBox";
import type { BaseUserInfo } from "../../constant/types";

interface ListMembersProps {
  selectType: "single" | "multiple";
  /** Gets nobody when it is cancelled. */
  onSubmit: (selectedUsers: BaseUserInfo[]) => void;
}

const ListMembers = ({ selectType, onSubmit }: ListMembersProps) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [usersList, setUsersList] = useState<BaseUserInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<BaseUserInfo[]>([]);

  useEffect(() => {
    const delayDebounce = setTimeout(async () => {
      try {
        setLoading(true);
        setUsersList(await getUserslist(searchTerm));
      } catch (error) {
        console.error("Error fetching users:", error);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchTerm]);

  const isSelected = (user: BaseUserInfo) => selectedUsers.some((u) => u._id === user._id);

  const toggleSelect = (user: BaseUserInfo) => {
    if (selectType === "single") setSelectedUsers([user]);
    else if (isSelected(user)) setSelectedUsers(selectedUsers.filter((u) => u._id !== user._id));
    else setSelectedUsers([...selectedUsers, user]);
  };

  const submit = (users: BaseUserInfo[]) => {
    onSubmit(users);
    setSelectedUsers([]);
  };

  return (
    <div className="w-[80vw] sm:w-[80vw] lg:w-[30vw] py-2">
      {/* Search Input */}
      <input
        id="search-input"
        type="text"
        placeholder="Search users..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="border p-2 mb-4 w-full input-field"
      />

      {/* No Users Found */}
      {!loading && usersList.length === 0 && (
        <p className="h-20 text-center text-zinc-500 centered gap-2 flex-col">
          <SentimentDissatisfied />
          No users found.{" "}
          <span className="text-xs text-zinc-400">search a name</span>
        </p>
      )}

      {/* Loader */}
      {loading && (
        <div className="w-full centered">
          <Spinner />
        </div>
      )}

      {/* Users List */}
      <ul className="max-h-[50vh] overflow-auto pr-2">
        {usersList.map((user) => (
          <li
            key={user._id}
            className={`flex items-center hover:bg-zinc-100 px-3 rounded-md ${isSelected(user) ? "bg-zinc-200" : ""}`}
          >
            <UserIcon user={user} />
            <button
              type="button"
              aria-pressed={isSelected(user)}
              onClick={() => toggleSelect(user)}
              className="flex-1 min-w-0 px-4 py-5 text-left cursor-pointer"
            >
              <p className="text-sm/6 font-semibold text-black truncate">
                {user.firstName} {user.lastName}
              </p>
              <p className="mt-1 truncate text-xs/5 text-gray-400">{user.email}</p>
            </button>

            {selectType === "multiple" && (
              <DvcCheckBox
                label={`Select ${user.firstName}`}
                checked={isSelected(user)}
                onChange={() => toggleSelect(user)}
              />
            )}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button
          onClick={() => submit([])}
          className="!w-full mt-5 !py-3 input-grad-btn-invert disabled:opacity-55"
        >
          Cancel
        </button>
        <button
          disabled={selectedUsers.length === 0}
          onClick={() => submit(selectedUsers)}
          className="!w-full mt-5 !py-3 input-grad-btn disabled:opacity-55"
        >
          <Add /> Go to chat
        </button>
      </div>
    </div>
  );
};

export default ListMembers;
