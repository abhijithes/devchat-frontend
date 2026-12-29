import { useState } from "react";
import type { namesIn } from "../../utils/mentions";
import MessageText from "./MessageText";

interface ReadMoreProps {
    text: string;
    limit?: number;
    /** The people it mentions */
    names: ReturnType<typeof namesIn>;
}

const ReadMore = ({ text, limit = 180, names }: ReadMoreProps) => {
    const [expanded, setExpanded] = useState(false);

    if (text.length <= limit) {
        return (
            <span className="whitespace-pre-wrap break-words pl-1 md:pl-3 pt-1">
                <MessageText text={text} names={names} />
            </span>
        );
    }

    const displayText = expanded ? text : text.slice(0, limit) + "...";

    return (
        <span className="whitespace-pre-wrap break-words pl-1 md:pl-3 pt-1 block">
            <MessageText text={displayText} names={names} />

            <button
                onClick={() => setExpanded(!expanded)}
                className="ml-2 cursor-pointer text-blue-600 hover:underline"
            >
                {expanded ? "Read less" : "Read more"}
            </button>
        </span>
    );
};

export default ReadMore;
