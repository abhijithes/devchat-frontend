import { Link as PageLink } from "react-router-dom";
import type { namesIn } from "../../utils/mentions";
import { splitAtNames } from "../../utils/mentions";
import { boardPath } from "../board/boardLink";
import { findGithubLink, shortName } from "../github-cards/githubLink";

interface MessageTextProps {
    text: string;
    /** The people it mentions */
    names: ReturnType<typeof namesIn>;
}

/** One to a pull request or an issue is written short, such as "shop-app#214". */
const Link = ({ address }: { address: string }) => {
    const board = boardPath(address);
    if (board) {
        return (
            <PageLink to={board} state={{ openedHere: true }} className="text-blue-600 underline hover:text-blue-700">
                Open the whiteboard
            </PageLink>
        );
    }
    const found = findGithubLink(address);
    const github = found && address.startsWith(found.url) ? found : null;
    const url = github?.url ?? address;
    return (
        <>
            <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline hover:text-blue-700 break-all"
            >
                {github ? shortName(github) : url}
            </a>
            {address.slice(url.length)}
        </>
    );
};

/** The words of a message, with its links and the names of people who are mentioned. */
const MessageText = ({ text, names }: MessageTextProps) => {
    const isYou = (part: string) =>
        names.some((mention) => mention.isYou && mention.name.toLowerCase() === part.slice(1).toLowerCase());

    return text.split(/(https?:\/\/[^\s]+)/g).map((part, index) =>
        /^https?:\/\//.test(part) ? (
            <Link key={index} address={part} />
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
