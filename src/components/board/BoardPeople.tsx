import type { BaseUserInfo } from "../../constant/types";
import { fullName } from "../../utils/fullName";
import Avatar from "../userIcon/Avatar";

const MAX_PICTURES = 3;

interface BoardPeopleProps {
    /** The others on the board */
    people: BaseUserInfo[];
    onGoTo: (person: BaseUserInfo) => void;
}

/** Who else is on the board. Pressing someone moves to where they point. */
const BoardPeople = ({ people, onGoTo }: BoardPeopleProps) => {
    const hidden = people.length - MAX_PICTURES;
    return (
        <div className="shrink-0 flex items-center -space-x-2">
            {people.slice(0, MAX_PICTURES).map((person) => (
                <button
                    key={person._id}
                    type="button"
                    onClick={() => onGoTo(person)}
                    aria-label={`Go to where ${person.firstName} is`}
                    title={fullName(person)}
                    className="rounded-full cursor-pointer hover:z-10 focus-visible:z-10"
                >
                    <Avatar name={person.firstName} picture={person.profilePicture} style="size-9 text-sm" />
                </button>
            ))}
            {hidden > 0 && (
                <span className="relative size-9 centered rounded-full border-2 border-white bg-zinc-200 text-xs font-semibold text-zinc-700">
                    +{hidden}
                </span>
            )}
        </div>
    );
};

export default BoardPeople;
