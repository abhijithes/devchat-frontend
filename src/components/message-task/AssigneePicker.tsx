import type { BaseUserInfo } from "../../constant/types";
import { fullName } from "../../utils/fullName";
import { getUserPublicInfo } from "../../utils/token";
import Avatar from "../userIcon/Avatar";
import { Option, Picker } from "./Picker";

interface AssigneePickerProps {
    projectName?: string;
    /** Everyone in the project, once they are loaded. */
    members?: BaseUserInfo[];
    /** The others in the chat. */
    chatMembers: BaseUserInfo[];
    assignee?: BaseUserInfo;
    isOpen: boolean;
    onToggle: () => void;
    onChoose: (id: string) => void;
}

/** Who the task is for: the people of the project, those from this chat first. */
const AssigneePicker = ({ projectName, members, chatMembers, assignee, isOpen, onToggle, onChoose }: AssigneePickerProps) => {
    const myId = getUserPublicInfo()?.id;
    const nameOf = (person: BaseUserInfo) => `${fullName(person)}${person._id === myId ? " (you)" : ""}`;
    const isInChat = ({ _id }: BaseUserInfo) => _id === myId || chatMembers.some((person) => person._id === _id);

    const people = members ?? [];
    const outside = chatMembers.filter(({ _id, removed }) => !removed && !people.some((person) => person._id === _id));
    const groups = [
        { title: "In this chat", people: people.filter(isInChat) },
        { title: `Also in ${projectName}`, people: people.filter((person) => !isInChat(person)) },
        // Shown, so that nobody wonders why they are missing.
        { title: `Not in ${projectName} yet`, people: outside, isOutside: true },
    ];

    return (
        <Picker
            label="Who is it for?"
            placeholder={!projectName ? "Choose the project first" : members ? "Choose a person" : "Loading people..."}
            value={
                assignee && (
                    <>
                        <Avatar name={assignee.firstName} picture={assignee.profilePicture} style="size-7 text-xs" />
                        <span className="truncate">{nameOf(assignee)}</span>
                    </>
                )
            }
            isOpen={isOpen && !!members}
            disabled={!members}
            onToggle={onToggle}
        >
            {groups.map(
                ({ title, people, isOutside }) =>
                    people.length > 0 && (
                        <div key={title} role="group" aria-label={title}>
                            <p className="px-2.5 pt-2 pb-1 text-[13px] font-medium text-zinc-500">{title}</p>
                            {people.map((person) => (
                                <Option
                                    key={person._id}
                                    title={nameOf(person)}
                                    note={isOutside ? "Add them to the project first" : person.email}
                                    picture={<Avatar name={person.firstName} picture={person.profilePicture} style="size-9" />}
                                    isChosen={person._id === assignee?._id}
                                    disabled={isOutside}
                                    onChoose={() => onChoose(person._id)}
                                />
                            ))}
                        </div>
                    ),
            )}
        </Picker>
    );
};

export default AssigneePicker;
