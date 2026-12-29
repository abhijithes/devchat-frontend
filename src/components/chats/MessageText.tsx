import type { namesIn } from "../../utils/mentions";
import { splitAtNames } from "../../utils/mentions";

interface MessageTextProps {
    text: string;
    /** The people it mentions */
    names: ReturnType<typeof namesIn>;
}

/** The words of a message, with its links and the names of people who are mentioned. */
const MessageText = ({ text, names }: MessageTextProps) => {
    const isYou = (part: string) =>
        names.some((mention) => mention.isYou && mention.name.toLowerCase() === part.slice(1).toLowerCase());

    return text.split(/(https?:\/\/[^\s]+)/g).map((part, index) =>
        /^https?:\/\//.test(part) ? (
            <a
                key={index}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline hover:text-blue-700 break-all"
            >
                {part}
            </a>
        ) : (
            <span key={index}>
                {splitAtNames(part, names.map(({ name }) => name)).map((piece, position) =>
                    piece.isName ? (
                        <span
                            key={position}
                            className={`font-medium text-violet-700 ${isYou(piece.text) ? "bg-violet-100 rounded-md px-1 py-px" : ""}`}
                        >
                            {piece.text}
                        </span>
                    ) : (
                        piece.text
                    ),
                )}
            </span>
        ),
    );
};

export default MessageText;
