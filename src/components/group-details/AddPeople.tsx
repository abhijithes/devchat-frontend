import { useQuery } from "@tanstack/react-query";
import { Check, Search } from "lucide-react";
import { useEffect, useState } from "react";
import type { BaseUserInfo } from "../../constant/types";
import { useUsersInChat } from "../../contexts/chatListContext";
import { addGroupMembers, getUserslist } from "../../services/chat-service";
import type { ChatsListType } from "../../types/chat";
import { getUserPublicInfo } from "../../utils/token";
import Spinner from "../loaders/Spinner";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import Avatar from "../userIcon/Avatar";
import { useGroupChange } from "./useGroupChange";

const PersonOption = ({ person, checked, onToggle }: { person: BaseUserInfo; checked: boolean; onToggle: () => void }) => (
    <li>
        <label className="flex items-center gap-3.5 p-2 pr-3 rounded-xl cursor-pointer hover:bg-zinc-100 has-focus-visible:ring-2 has-focus-visible:ring-violet-500 transition-colors">
            <Avatar name={person.firstName} picture={person.profilePicture} style="size-11" />
            <span className="flex-1 min-w-0">
                <span className="block truncate text-[15px] font-medium">
                    {person.firstName} {person.lastName}
                </span>
                <span className="block truncate text-[13px] text-zinc-500">{person.email}</span>
            </span>
            <input type="checkbox" checked={checked} onChange={onToggle} className="sr-only" />
            <span
                aria-hidden="true"
                className={`size-5.5 shrink-0 centered rounded-md border-2 transition-colors ${
                    checked ? "bg-linear-to-tr from-cyan-300 to-blue-700 border-blue-600 text-white" : "border-gray-400"
                }`}
            >
                {checked && <Check size={14} strokeWidth={3} />}
            </span>
        </label>
    </li>
);

/** Everyone in your chats, once. The people you know come up before you search. */
const peopleInChats = (chats: ChatsListType[]) => {
    const myId = getUserPublicInfo()?.id;
    const people = new Map(chats.flatMap(({ allMembers }) => allMembers).map((person) => [person._id, person]));
    return [...people.values()].filter(({ _id, removed }) => _id !== myId && !removed);
};

/** Finds people who aren't in the group yet, and adds the chosen ones together. */
const AddPeople = ({ chat, onDone }: { chat: ChatsListType; onDone: () => void }) => {
    const { showSnackBar } = useSnackBar();
    const { usersInChat } = useUsersInChat();
    const [searchTerm, setSearchTerm] = useState("");
    const [chosen, setChosen] = useState<BaseUserInfo[]>([]);

    // Searches once the typing stops
    const [search, setSearch] = useState("");
    useEffect(() => {
        const timer = setTimeout(() => setSearch(searchTerm.trim()), 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const { data, isLoading, isError } = useQuery({
        queryKey: ["users", "chat", search],
        queryFn: () => getUserslist(search),
        enabled: !!search,
    });
    const found = search ? data : peopleInChats(usersInChat);
    const people = (found ?? []).filter(({ _id }) => !chat.allMembers.some((member) => member._id === _id));

    const isChosen = ({ _id }: BaseUserInfo) => chosen.some((person) => person._id === _id);
    const toggle = (person: BaseUserInfo) =>
        setChosen(isChosen(person) ? chosen.filter(({ _id }) => _id !== person._id) : [...chosen, person]);

    const { mutate: add, isPending: isAdding } = useGroupChange(
        (added: BaseUserInfo[]) =>
            addGroupMembers(
                chat.roomId,
                added.map(({ _id }) => _id),
            ),
        {
            onSaved: (added) => {
                showSnackBar(added.length === 1 ? `${added[0].firstName} was added` : `${added.length} people were added`, "info", 3000);
                onDone();
            },
            failed: "They couldn't be added. Please try again.",
        },
    );

    return (
        <>
            <div className="relative shrink-0 px-5 pt-1 pb-3">
                <Search size={18} aria-hidden="true" className="absolute left-8 top-4 text-zinc-500" />
                <input
                    type="search"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search by name or email"
                    aria-label="Search by name or email"
                    autoComplete="off"
                    className="input-field !pl-10 !py-2.5"
                />
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-3">
                {isLoading && (
                    <div className="centered py-10">
                        <Spinner />
                    </div>
                )}
                {isError && <p className="px-5 py-10 text-center text-zinc-500">People couldn't be loaded. Please try again.</p>}
                {found && people.length === 0 && (
                    <p className="px-5 py-10 text-center text-zinc-500">
                        {search ? "Nobody new matches that search." : "Search for someone to add."}
                    </p>
                )}
                <ul>
                    {people.map((person) => (
                        <PersonOption key={person._id} person={person} checked={isChosen(person)} onToggle={() => toggle(person)} />
                    ))}
                </ul>
            </div>

            <div className="shrink-0 px-5 pt-3 pb-5 border-t border-zinc-200">
                <p className="mb-2.5 text-center text-[13px] text-zinc-500">They will see the group's earlier messages.</p>
                <button
                    type="button"
                    onClick={() => add(chosen)}
                    disabled={chosen.length === 0 || isAdding}
                    className="w-full !py-3 input-grad-btn disabled:opacity-40"
                >
                    {isAdding
                        ? "Adding..."
                        : chosen.length === 0
                          ? "Add people"
                          : `Add ${chosen.length} ${chosen.length === 1 ? "person" : "people"}`}
                </button>
            </div>
        </>
    );
};

export default AddPeople;
